/**
 * Main work area holding tiles with tabs.
 * Placeholder until Phase 3. See docs/ui/Canvas and Tiles.md
 */
export function Canvas() {
  return (
    <main className="canvas">
      <section className="tile">
        <div className="tile__tabs">
          <span className="tile__tab tile__tab--active">Welcome</span>
        </div>
        <div className="tile__body">
          <h1>Dungeon Manager</h1>
          <p>Open a campaign folder to get started.</p>
          <button className="mana-button">Open campaign</button>
        </div>
      </section>
    </main>
  );
}
