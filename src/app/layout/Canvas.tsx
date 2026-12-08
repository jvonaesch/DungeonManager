import { Icon } from '../../icons/Icon';

/**
 * Main work area holding tiles with tabs.
 * Placeholder until Phase 3. See docs/ui/Canvas and Tiles.md
 */
export function Canvas() {
  return (
    <main className="canvas">
      <section className="tile">
        <div className="tile__tabs" role="tablist">
          <span className="tile__tab tile__tab--active" role="tab" aria-selected="true">
            Welcome
          </span>
        </div>
        <div className="tile__body welcome">
          <Icon name="d20" size={48} className="icon welcome__mark" />
          <h1>Dungeon Manager</h1>
          <p className="text-muted">Open a campaign folder to get started.</p>
          <button type="button" className="mana-button">
            Open campaign
          </button>
        </div>
      </section>
    </main>
  );
}
