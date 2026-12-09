package io.github.jvonaesch.dungeonmanager;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.UriPermission;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Campaign folders through Android's Storage Access Framework: the system folder picker
 * (ACTION_OPEN_DOCUMENT_TREE) with a persisted permission, and file operations inside the picked folder.
 * Paths are `/`-separated and relative to the picked folder ("" is the folder itself).
 * The web side is src/features/campaign/fs/nativeFs.ts. See docs/setup/Android App.md#Campaign folders
 */
@CapacitorPlugin(name = "CampaignFolder")
public class CampaignFolderPlugin extends Plugin {

    private static final String[] COLUMNS = {
        Document.COLUMN_DOCUMENT_ID,
        Document.COLUMN_DISPLAY_NAME,
        Document.COLUMN_MIME_TYPE,
        Document.COLUMN_LAST_MODIFIED
    };
    /** Created files keep exactly the name they were given (a typed MIME type may make providers add an extension). */
    private static final String FILE_MIME = "application/octet-stream";

    private static final int RW = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;

    /** One document: a file or a folder. */
    private static class Entry {

        final String id;
        final String name;
        final boolean directory;
        final long modified;

        Entry(String id, String name, String mime, long modified) {
            this.id = id;
            this.name = name;
            this.directory = Document.MIME_TYPE_DIR.equals(mime);
            this.modified = modified;
        }
    }

    private ContentResolver resolver() {
        return getContext().getContentResolver();
    }

    // Picking and permissions

    @PluginMethod
    public void pickFolder(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(RW | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
        startActivityForResult(call, intent, "folderPicked");
    }

    @ActivityCallback
    private void folderPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.reject("No folder was chosen.", "CANCELLED");
            return;
        }
        Uri tree = data.getData();
        try {
            // Keeps access after the app restarts (until the folder is forgotten or the app is uninstalled).
            resolver().takePersistableUriPermission(tree, RW);
            JSObject ret = new JSObject();
            ret.put("uri", tree.toString());
            ret.put("name", root(tree).name);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Could not open the folder: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void hasAccess(PluginCall call) {
        String uri = call.getString("uri", "");
        boolean granted = false;
        for (UriPermission p : resolver().getPersistedUriPermissions()) {
            if (p.getUri().toString().equals(uri) && p.isReadPermission() && p.isWritePermission()) granted = true;
        }
        if (granted) {
            // The folder may have been deleted or the storage removed.
            try {
                root(Uri.parse(uri));
            } catch (Exception e) {
                granted = false;
            }
        }
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void release(PluginCall call) {
        try {
            resolver().releasePersistableUriPermission(Uri.parse(call.getString("uri", "")), RW);
        } catch (Exception ignored) {
            // Not granted (any more): nothing to release.
        }
        call.resolve();
    }

    // Reading

    @PluginMethod
    public void readTree(PluginCall call) {
        try {
            Uri tree = tree(call);
            Entry start = require(tree, call.getString("path", ""));
            if (!start.directory) throw new IOException("Not a folder.");
            JSObject ret = new JSObject();
            ret.put("entries", walk(tree, start.id));
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage(), e);
        }
    }

    private JSArray walk(Uri tree, String parentId) throws IOException {
        JSArray out = new JSArray();
        for (Entry child : children(tree, parentId)) {
            JSObject node = new JSObject();
            node.put("name", child.name);
            node.put("directory", child.directory);
            node.put("lastModified", child.modified);
            if (child.directory) node.put("children", walk(tree, child.id));
            out.put(node);
        }
        return out;
    }

    @PluginMethod
    public void stat(PluginCall call) {
        try {
            Entry entry = find(tree(call), call.getString("path", ""));
            JSObject ret = new JSObject();
            ret.put("exists", entry != null);
            if (entry != null) {
                ret.put("directory", entry.directory);
                ret.put("lastModified", entry.modified);
            }
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void readFile(PluginCall call) {
        try {
            Uri tree = tree(call);
            String path = call.getString("path", "");
            Entry entry = require(tree, path);
            if (entry.directory) throw new IOException(path + " is a folder.");
            byte[] bytes;
            try (InputStream in = resolver().openInputStream(doc(tree, entry.id))) {
                if (in == null) throw new IOException("Could not read " + path);
                bytes = readAll(in);
            }
            JSObject ret = new JSObject();
            ret.put("data", base64(call) ? Base64.encodeToString(bytes, Base64.NO_WRAP) : new String(bytes, StandardCharsets.UTF_8));
            ret.put("lastModified", entry.modified);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage(), e);
        }
    }

    // Writing

    @PluginMethod
    public void writeFile(PluginCall call) {
        try {
            Uri tree = tree(call);
            String path = call.getString("path", "");
            String data = call.getString("data", "");
            byte[] bytes = base64(call) ? Base64.decode(data, Base64.DEFAULT) : data.getBytes(StandardCharsets.UTF_8);
            String parentId = mkdirs(tree, parent(path));
            Entry existing = child(tree, parentId, name(path));
            Uri target;
            if (existing == null) target = create(tree, parentId, FILE_MIME, name(path));
            else if (existing.directory) throw new IOException(path + " is a folder.");
            else target = doc(tree, existing.id);
            write(target, bytes);
            JSObject ret = new JSObject();
            Entry written = find(tree, path);
            ret.put("lastModified", written != null ? written.modified : System.currentTimeMillis());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void mkdir(PluginCall call) {
        try {
            mkdirs(tree(call), call.getString("path", ""));
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void remove(PluginCall call) {
        try {
            Uri tree = tree(call);
            String path = call.getString("path", "");
            if (path.isEmpty()) throw new IOException("The campaign folder itself cannot be deleted.");
            Entry entry = find(tree, path);
            if (entry != null && !DocumentsContract.deleteDocument(resolver(), doc(tree, entry.id))) {
                throw new IOException("Could not delete " + path);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void move(PluginCall call) {
        try {
            Uri tree = tree(call);
            String from = call.getString("from", "");
            String to = call.getString("to", "");
            Entry source = require(tree, from);
            if (find(tree, to) != null) throw new IOException("\"" + name(to) + "\" already exists.");
            Entry fromParent = require(tree, parent(from));
            String toParentId = mkdirs(tree, parent(to));
            Uri sourceUri = doc(tree, source.id);
            if (fromParent.id.equals(toParentId)) {
                // Same folder: a rename.
                if (DocumentsContract.renameDocument(resolver(), sourceUri, name(to)) == null) {
                    throw new IOException("Could not rename " + from);
                }
                call.resolve();
                return;
            }
            boolean moved = false;
            if (name(from).equals(name(to))) {
                try {
                    moved = DocumentsContract.moveDocument(resolver(), sourceUri, doc(tree, fromParent.id), doc(tree, toParentId)) != null;
                } catch (Exception unsupported) {
                    moved = false; // Not every provider can move documents: copy instead.
                }
            }
            if (!moved) {
                copy(tree, source, toParentId, name(to));
                DocumentsContract.deleteDocument(resolver(), sourceUri);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage(), e);
        }
    }

    private void copy(Uri tree, Entry source, String parentId, String newName) throws IOException {
        if (source.directory) {
            Uri dir = create(tree, parentId, Document.MIME_TYPE_DIR, newName);
            String dirId = DocumentsContract.getDocumentId(dir);
            for (Entry child : children(tree, source.id)) copy(tree, child, dirId, child.name);
            return;
        }
        Uri target = create(tree, parentId, FILE_MIME, newName);
        try (InputStream in = resolver().openInputStream(doc(tree, source.id))) {
            if (in == null) throw new IOException("Could not read " + source.name);
            write(target, readAll(in));
        }
    }

    // "Export as .zip": the system's save dialog

    @PluginMethod
    public void saveFile(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(call.getString("mimeType", FILE_MIME));
        intent.putExtra(Intent.EXTRA_TITLE, call.getString("name", "export"));
        startActivityForResult(call, intent, "fileSaveTargetPicked");
    }

    @ActivityCallback
    private void fileSaveTargetPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.reject("Saving was cancelled.", "CANCELLED");
            return;
        }
        try {
            write(data.getData(), Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not save the file: " + e.getMessage(), e);
        }
    }

    // Helpers

    private static Uri tree(PluginCall call) throws IOException {
        String uri = call.getString("uri");
        if (uri == null || uri.isEmpty()) throw new IOException("No campaign folder given.");
        return Uri.parse(uri);
    }

    private static boolean base64(PluginCall call) {
        return "base64".equals(call.getString("encoding", "utf8"));
    }

    private static Uri doc(Uri tree, String id) {
        return DocumentsContract.buildDocumentUriUsingTree(tree, id);
    }

    private static String parent(String path) {
        int i = path.lastIndexOf('/');
        return i < 0 ? "" : path.substring(0, i);
    }

    private static String name(String path) {
        return path.substring(path.lastIndexOf('/') + 1);
    }

    private Entry root(Uri tree) throws IOException {
        String id = DocumentsContract.getTreeDocumentId(tree);
        try (Cursor c = resolver().query(doc(tree, id), COLUMNS, null, null, null)) {
            if (c == null || !c.moveToFirst()) throw new FileNotFoundException("The campaign folder is not available.");
            return entry(c);
        }
    }

    private static Entry entry(Cursor c) {
        return new Entry(c.getString(0), c.getString(1), c.getString(2), c.isNull(3) ? 0 : c.getLong(3));
    }

    private List<Entry> children(Uri tree, String parentId) throws IOException {
        List<Entry> out = new ArrayList<>();
        Uri uri = DocumentsContract.buildChildDocumentsUriUsingTree(tree, parentId);
        try (Cursor c = resolver().query(uri, COLUMNS, null, null, null)) {
            if (c == null) throw new IOException("Could not list the folder.");
            while (c.moveToNext()) out.add(entry(c));
        }
        return out;
    }

    private Entry child(Uri tree, String parentId, String name) throws IOException {
        for (Entry e : children(tree, parentId)) if (e.name.equals(name)) return e;
        return null;
    }

    /** The document at `path`, or null if it does not exist. */
    private Entry find(Uri tree, String path) throws IOException {
        Entry current = root(tree);
        for (String part : path.split("/")) {
            if (part.isEmpty()) continue;
            if (!current.directory) return null;
            current = child(tree, current.id, part);
            if (current == null) return null;
        }
        return current;
    }

    private Entry require(Uri tree, String path) throws IOException {
        Entry entry = find(tree, path);
        if (entry == null) throw new FileNotFoundException("Not found: " + path);
        return entry;
    }

    /** Creates missing folders along `path`; returns the document id of the last one. */
    private String mkdirs(Uri tree, String path) throws IOException {
        Entry current = root(tree);
        for (String part : path.split("/")) {
            if (part.isEmpty()) continue;
            Entry next = child(tree, current.id, part);
            if (next == null) {
                Uri created = create(tree, current.id, Document.MIME_TYPE_DIR, part);
                next = new Entry(DocumentsContract.getDocumentId(created), part, Document.MIME_TYPE_DIR, 0);
            } else if (!next.directory) {
                throw new IOException("\"" + part + "\" is a file, not a folder.");
            }
            current = next;
        }
        return current.id;
    }

    private Uri create(Uri tree, String parentId, String mime, String name) throws IOException {
        Uri created = DocumentsContract.createDocument(resolver(), doc(tree, parentId), mime, name);
        if (created == null) throw new IOException("Could not create \"" + name + "\".");
        return created;
    }

    private void write(Uri target, byte[] bytes) throws IOException {
        OutputStream out;
        try {
            out = resolver().openOutputStream(target, "wt"); // truncate first
        } catch (IllegalArgumentException | FileNotFoundException unsupported) {
            out = resolver().openOutputStream(target, "w"); // some providers only know "w"
        }
        if (out == null) throw new IOException("Could not write the file.");
        try (OutputStream o = out) {
            o.write(bytes);
        }
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        byte[] chunk = new byte[16384];
        for (int n; (n = in.read(chunk)) != -1; ) buffer.write(chunk, 0, n);
        return buffer.toByteArray();
    }
}
