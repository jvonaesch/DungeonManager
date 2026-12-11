/** Empty tab from the + button; the next file that is opened fills it. See docs/ui/Canvas and Tiles.md#Opening files */
export function BlankPanel() {
  return (
    <div className="doc doc--loading">
      <p className="text-muted">Select a file in the sidebar to open it in this tab.</p>
    </div>
  );
}
