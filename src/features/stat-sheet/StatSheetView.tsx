import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../../icons/Icon';
import {
  COIN_KEYS,
  type AbilityKey,
  type Attack,
  type Currency,
  type EquipmentItem,
  type Feature,
  type Spell,
  type StatSheet,
} from '../../types/statSheet';
import { d20 } from '../dice/dice';
import { parseNotation } from '../dice/notation';
import {
  ABILITY_NAMES,
  ABILITY_ORDER,
  derivedProficiencyBonus,
  formatModifier,
  initiativeBonus,
  isSavingThrowSet,
  isSkillSet,
  modifierOf,
  passivePerception,
  proficiencyOf,
  savingThrowBonus,
  savingThrowProficiency,
  showsUnsetProficiencies,
  skillBonus,
  skillProficiency,
  SKILLS,
  spellAttackBonus,
  spellSaveDc,
  withCreatureSavingThrow,
  withCreatureSkill,
  withHitPoints,
  withSkillOverride,
} from './abilities';
import {
  AddButton,
  NumberField,
  RemoveButton,
  Rollable,
  RollableNotation,
  TagList,
  TextArea,
  TextField,
} from './fields';
import { deleteUnusedPortrait, savePortrait, usePortraitUrl } from './portrait';
import { useSettings, type SheetMode } from '../settings/settingsStore';
import { confirm } from '../../app/dialogs/confirmStore';
import '../../styles/stat-sheet.css';

/**
 * Stat Sheet view: portrait and ability scores on top, the rest of the sheet below.
 * Edit mode unlocks everything; view mode only the live play values. See docs/ui/Stat Sheet View.md
 */
export interface StatSheetViewProps {
  path: string;
  sheet: StatSheet;
  mode: SheetMode;
  /** False for read-only campaigns: nothing can be changed. */
  writable: boolean;
  onChange: (next: StatSheet) => void;
}

const SPELL_LEVEL_NAMES = [
  'Cantrips',
  '1st level',
  '2nd level',
  '3rd level',
  '4th level',
  '5th level',
  '6th level',
  '7th level',
  '8th level',
  '9th level',
];

export function StatSheetView({ path, sheet, mode, writable, onChange }: StatSheetViewProps) {
  const edit = writable && mode === 'edit';
  /** Live play values (HP, XP, status effects, concentration, spell slots) stay editable in view mode. */
  const live = writable;
  const set = (patch: Partial<StatSheet>) => onChange({ ...sheet, ...patch });
  const who = sheet.name || 'Unnamed';
  const character = sheet.kind === 'character';
  const showUnsetDefault = useSettings((s) => (character ? s.showUnsetForCharacters : s.showUnsetForCreatures));
  const showUnset = showsUnsetProficiencies(sheet, showUnsetDefault) || edit;
  const setHitPoints = (hitPoints: StatSheet['hitPoints']) => set(withHitPoints(sheet, hitPoints));

  const setAttack = (i: number, patch: Partial<Attack>) =>
    set({ attacks: sheet.attacks.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  const setFeature = (i: number, patch: Partial<Feature>) =>
    set({ features: sheet.features.map((f, j) => (j === i ? { ...f, ...patch } : f)) });

  return (
    <div className={`sheet sheet--${edit ? 'edit' : 'view'}`}>
      <header className="sheet__top">
        <Portrait path={path} sheet={sheet} editable={edit} onChange={(portrait) => set({ portrait })} />
        <div className="sheet__identity">
          {edit ? (
            <TextField
              label="Name"
              value={sheet.name}
              onChange={(name) => set({ name })}
              editable
              className="sheet__name-input"
            />
          ) : (
            <h2 className="sheet__name">{who}</h2>
          )}
          <Identity sheet={sheet} edit={edit} set={set} />
        </div>
        <ul className="sheet__abilities" aria-label="Ability scores">
          {ABILITY_ORDER.map((key) => {
            const mod = modifierOf(sheet, key);
            return (
              <li key={key} className="ability">
                <span className="ability__name" title={ABILITY_NAMES[key]}>
                  {key.toUpperCase()}
                </span>
                <Rollable
                  dice={d20(mod)}
                  label={`${who} · ${ABILITY_NAMES[key]} check`}
                  name={`${ABILITY_NAMES[key]} check`}
                  className="ability__mod"
                >
                  {formatModifier(mod)}
                </Rollable>
                <NumberField
                  label={`${ABILITY_NAMES[key]} score`}
                  value={sheet.abilities[key]}
                  min={1}
                  max={30}
                  editable={edit}
                  className="ability__score"
                  onChange={(v) => set({ abilities: { ...sheet.abilities, [key]: v } })}
                />
              </li>
            );
          })}
        </ul>
      </header>

      <section className="sheet__vitals" aria-label="Combat">
        <Stat label="Armor Class">
          <NumberField
            label="Armor Class"
            value={sheet.armorClass}
            min={0}
            max={99}
            editable={edit}
            onChange={(armorClass) => set({ armorClass })}
          />
        </Stat>
        <Stat label="Initiative">
          <Rollable
            dice={d20(initiativeBonus(sheet))}
            label={`${who} · Initiative`}
            name="Initiative"
            className="roll--big"
          >
            {formatModifier(initiativeBonus(sheet))}
          </Rollable>
          {edit && (
            <span className="stat__extra">
              <span className="text-muted">Bonus</span>
              <NumberField
                label="Initiative bonus"
                value={sheet.initiativeBonus ?? 0}
                min={-20}
                max={20}
                editable
                onChange={(initiativeBonus) => set({ initiativeBonus })}
              />
            </span>
          )}
        </Stat>
        <Stat label="Speed">
          <NumberField
            label="Speed"
            value={sheet.speed}
            min={0}
            max={999}
            editable={edit}
            onChange={(speed) => set({ speed })}
          />
          <span className="text-muted"> ft</span>
        </Stat>
        {(edit || character) && (
          <Stat label="Proficiency">
            {edit ? (
              <>
                <NumberField
                  label="Proficiency bonus"
                  value={proficiencyOf(sheet)}
                  blank={sheet.proficiencyBonus === undefined}
                  min={0}
                  max={20}
                  editable
                  onChange={(proficiencyBonus) => set({ proficiencyBonus })}
                />
                {sheet.proficiencyBonus === undefined ? (
                  <span className="stat__extra text-muted" title="Derived from level or challenge rating">
                    Auto {formatModifier(proficiencyOf(sheet))}
                  </span>
                ) : (
                  <button
                    type="button"
                    className="text-button stat__extra"
                    title={
                      derivedProficiencyBonus(sheet) === null
                        ? 'Clear the value'
                        : `Use ${formatModifier(derivedProficiencyBonus(sheet)!)} from ${character ? 'level' : 'challenge rating'}`
                    }
                    onClick={() => set({ proficiencyBonus: undefined })}
                  >
                    Auto
                  </button>
                )}
              </>
            ) : (
              <span className="num-value">{formatModifier(proficiencyOf(sheet))}</span>
            )}
          </Stat>
        )}
        <Stat label="Hit Points" wide>
          <span className="hp">
            <NumberField
              label="Current hit points"
              value={sheet.hitPoints.current}
              min={-999}
              max={9999}
              editable={live}
              className="hp__current"
              onChange={(current) => setHitPoints({ ...sheet.hitPoints, current })}
            />
            <span className="text-muted">/</span>
            <NumberField
              label="Maximum hit points"
              value={sheet.hitPoints.max}
              min={0}
              editable={edit}
              onChange={(max) => setHitPoints({ ...sheet.hitPoints, max })}
            />
            <span className="hp__temp">
              <span className="text-muted">Temp</span>
              <NumberField
                label="Temporary hit points"
                value={sheet.hitPoints.temp}
                min={0}
                editable={live}
                onChange={(temp) => setHitPoints({ ...sheet.hitPoints, temp })}
              />
            </span>
          </span>
        </Stat>
        <Stat label="Hit Dice">
          {edit ? (
            <TextField
              label="Hit dice"
              value={sheet.hitDice ?? ''}
              placeholder="e.g. 3d10"
              invalid={!!sheet.hitDice && !parseNotation(sheet.hitDice).ok}
              onChange={(hitDice) => set({ hitDice: hitDice || undefined })}
              editable
              className="sheet__short-input"
            />
          ) : (
            <RollableNotation notation={sheet.hitDice ?? ''} label={`${who} · Hit dice`} name="Hit dice" />
          )}
        </Stat>
        <Stat label="XP">
          <NumberField
            label="Experience points"
            value={sheet.xp}
            min={0}
            max={9999999}
            editable={live}
            onChange={(xp) => set({ xp })}
          />
        </Stat>
        <Stat label="Passive Perception">
          <span className="num-value">{passivePerception(sheet)}</span>
        </Stat>
      </section>

      <section className="sheet__status" aria-label="Conditions">
        <div className="sheet__status-item">
          <h3>Concentration</h3>
          {live ? (
            <span className="concentration">
              <input
                className="text-input"
                aria-label="Concentrating on"
                placeholder="Not concentrating"
                value={sheet.concentration ?? ''}
                onChange={(e) => set({ concentration: e.target.value || null })}
              />
              {sheet.concentration && (
                <button type="button" className="text-button" onClick={() => set({ concentration: null })}>
                  End
                </button>
              )}
            </span>
          ) : (
            <span className={sheet.concentration ? '' : 'text-muted'}>
              {sheet.concentration ?? 'Not concentrating'}
            </span>
          )}
        </div>
        <div className="sheet__status-item">
          <h3>Status effects</h3>
          <TagList
            label="Status effects"
            items={sheet.statusEffects}
            editable={live}
            placeholder="Add a status effect…"
            empty="None"
            onChange={(statusEffects) => set({ statusEffects })}
          />
        </div>
        {(character || sheet.deathSaves) && (
          <div className="sheet__status-item">
            <h3>Death saves</h3>
            <DeathSavesTrack
              saves={sheet.deathSaves ?? { successes: 0, failures: 0 }}
              editable={live}
              onChange={(deathSaves) => set({ deathSaves })}
            />
          </div>
        )}
        {(character || sheet.inspiration) && (
          <div className="sheet__status-item">
            <h3>Inspiration</h3>
            <Inspiration value={!!sheet.inspiration} editable={live} onChange={(inspiration) => set({ inspiration })} />
          </div>
        )}
      </section>

      <div className="sheet__body">
        <div className="sheet__column">
          {edit && (
            <label className="sheet__inline sheet__unset">
              <span className="text-muted">Un-set proficiencies in view mode</span>
              <select
                className="text-input"
                value={
                  sheet.showUnsetProficiencies === undefined
                    ? 'default'
                    : sheet.showUnsetProficiencies
                      ? 'show'
                      : 'hide'
                }
                onChange={(e) =>
                  set({ showUnsetProficiencies: e.target.value === 'default' ? undefined : e.target.value === 'show' })
                }
              >
                <option value="show">Show</option>
                <option value="hide">Hide</option>
                <option value="default">Default from Settings</option>
              </select>
            </label>
          )}
          <Card title="Saving Throws">
            {!showUnset && !ABILITY_ORDER.some((key) => isSavingThrowSet(sheet, key)) && (
              <p className="text-muted sheet__empty">None proficient</p>
            )}
            <ul className="checks">
              {ABILITY_ORDER.filter((key) => showUnset || isSavingThrowSet(sheet, key)).map((key) => {
                const proficient = sheet.savingThrowProficiencies.includes(key);
                const bonus = savingThrowBonus(sheet, key);
                return (
                  <li key={key} className="check">
                    {character ? (
                      <ProficiencyMark
                        level={proficient ? 1 : 0}
                        editable={edit}
                        label={`${ABILITY_NAMES[key]} saving throw proficiency`}
                        onChange={(level) =>
                          set({
                            savingThrowProficiencies: level
                              ? ABILITY_ORDER.filter((k) => k === key || sheet.savingThrowProficiencies.includes(k))
                              : sheet.savingThrowProficiencies.filter((k) => k !== key),
                          })
                        }
                      />
                    ) : (
                      edit && (
                        <CheckValue
                          label={`${ABILITY_NAMES[key]} saving throw value`}
                          value={savingThrowProficiency(sheet, key)}
                          onChange={(value) => set(withCreatureSavingThrow(sheet, key, value))}
                        />
                      )
                    )}
                    <span className="check__name">{ABILITY_NAMES[key]}</span>
                    <Rollable
                      dice={d20(bonus)}
                      label={`${who} · ${ABILITY_NAMES[key]} save`}
                      name={`${ABILITY_NAMES[key]} save`}
                    >
                      {formatModifier(bonus)}
                    </Rollable>
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card title="Skills">
            {!showUnset && !SKILLS.some((skill) => isSkillSet(sheet, skill.id)) && (
              <p className="text-muted sheet__empty">None proficient</p>
            )}
            {edit && (
              <p className="text-muted sheet__hint">
                {character
                  ? 'The number replaces the proficiency bonus for one skill, e.g. half proficiency. Leave it empty for the automatic value.'
                  : 'Each number is added to the ability modifier. Skills and saving throws at 0 are hidden in view mode.'}
              </p>
            )}
            <ul className="checks">
              {SKILLS.filter((skill) => showUnset || isSkillSet(sheet, skill.id)).map((skill) => {
                const bonus = skillBonus(sheet, skill);
                const manual = sheet.skillOverrides?.[skill.id];
                return (
                  <li key={skill.id} className="check">
                    {character ? (
                      <ProficiencyMark
                        level={sheet.skills[skill.id] ?? 0}
                        editable={edit}
                        expertise
                        manual={manual !== undefined}
                        label={`${skill.name} proficiency`}
                        onChange={(level) => {
                          const skills = { ...sheet.skills };
                          if (level) skills[skill.id] = level;
                          else delete skills[skill.id];
                          set({ skills });
                        }}
                      />
                    ) : (
                      edit && (
                        <CheckValue
                          label={`${skill.name} value`}
                          value={skillProficiency(sheet, skill.id)}
                          onChange={(value) => set(withCreatureSkill(sheet, skill.id, value))}
                        />
                      )
                    )}
                    <span className="check__name">
                      {skill.name} <span className="text-muted">({skill.ability.toUpperCase()})</span>
                    </span>
                    {edit && character && (
                      <span className="check__manual">
                        <NumberField
                          label={`${skill.name} manual proficiency value`}
                          value={skillProficiency(sheet, skill.id)}
                          blank={manual === undefined}
                          min={-20}
                          max={30}
                          editable
                          onChange={(value) => set(withSkillOverride(sheet, skill.id, value))}
                        />
                        {manual !== undefined && (
                          <button
                            type="button"
                            className="icon-button check__reset"
                            aria-label={`Use the automatic ${skill.name} value`}
                            title="Use the automatic value"
                            onClick={() => set(withSkillOverride(sheet, skill.id, undefined))}
                          >
                            <Icon name="close" size={12} />
                          </button>
                        )}
                      </span>
                    )}
                    <Rollable dice={d20(bonus)} label={`${who} · ${skill.name}`} name={skill.name}>
                      {formatModifier(bonus)}
                    </Rollable>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>

        <div className="sheet__column">
          <Card title="Attacks">
            {sheet.attacks.length === 0 && !edit && <p className="text-muted sheet__empty">No attacks</p>}
            {sheet.attacks.length > 0 && (
              <ul className="attacks">
                {sheet.attacks.map((attack, i) =>
                  edit ? (
                    <li key={i} className="attack attack--edit">
                      <TextField
                        label="Attack name"
                        value={attack.name}
                        editable
                        onChange={(name) => setAttack(i, { name })}
                      />
                      <span className="attack__field">
                        <span className="text-muted">To hit</span>
                        <NumberField
                          label={`${attack.name} to hit`}
                          value={attack.toHit}
                          min={-20}
                          max={30}
                          editable
                          onChange={(toHit) => setAttack(i, { toHit })}
                        />
                      </span>
                      <TextField
                        label={`${attack.name} damage`}
                        placeholder="Damage, e.g. 1d8+3"
                        value={attack.damage}
                        invalid={!parseNotation(attack.damage).ok}
                        editable
                        onChange={(damage) => setAttack(i, { damage })}
                      />
                      <TextField
                        label={`${attack.name} damage type`}
                        placeholder="Type"
                        value={attack.damageType ?? ''}
                        editable
                        onChange={(damageType) => setAttack(i, { damageType: damageType || undefined })}
                      />
                      <TextField
                        label={`${attack.name} notes`}
                        placeholder="Notes"
                        value={attack.notes ?? ''}
                        editable
                        onChange={(notes) => setAttack(i, { notes: notes || undefined })}
                        className="attack__notes"
                      />
                      <RemoveButton
                        label={`Remove ${attack.name || 'attack'}`}
                        onClick={() => set({ attacks: sheet.attacks.filter((_, j) => j !== i) })}
                      />
                    </li>
                  ) : (
                    <li key={i} className="attack">
                      <span className="attack__name">{attack.name}</span>
                      <Rollable
                        dice={d20(attack.toHit)}
                        label={`${who} · ${attack.name} attack`}
                        name={`${attack.name} attack`}
                      >
                        {formatModifier(attack.toHit)}
                      </Rollable>
                      <span className="attack__damage">
                        <RollableNotation
                          notation={attack.damage}
                          label={`${who} · ${attack.name} damage`}
                          name={`${attack.name} damage`}
                        />
                        {attack.damageType && <span className="text-muted"> {attack.damageType}</span>}
                      </span>
                      {attack.notes && <span className="attack__notes text-muted">{attack.notes}</span>}
                    </li>
                  ),
                )}
              </ul>
            )}
            {edit && (
              <AddButton
                onClick={() => set({ attacks: [...sheet.attacks, { name: 'New attack', toHit: 0, damage: '1d6' }] })}
              >
                Add attack
              </AddButton>
            )}
          </Card>

          <SpellcastingCard sheet={sheet} edit={edit} live={live} set={set} who={who} />
        </div>

        <div className="sheet__column">
          <Card title="Proficiencies & Languages">
            <TagList
              label="Proficiencies"
              items={sheet.proficiencies}
              editable={edit}
              placeholder="Add armor, weapon, tool or language…"
              empty="None"
              onChange={(proficiencies) => set({ proficiencies })}
            />
          </Card>
          {(edit || character || sheet.equipment?.length || sheet.currency) && (
            <EquipmentCard sheet={sheet} edit={edit} live={live} set={set} />
          )}
          <Card title="Features & Traits">
            {sheet.features.length === 0 && !edit && <p className="text-muted sheet__empty">No features</p>}
            <ul className="features">
              {sheet.features.map((feature, i) => (
                <li key={i} className="feature">
                  {edit ? (
                    <>
                      <div className="feature__head">
                        <TextField
                          label="Feature name"
                          value={feature.name}
                          editable
                          onChange={(name) => setFeature(i, { name })}
                        />
                        <TextField
                          label="Feature source"
                          placeholder="Source"
                          value={feature.source ?? ''}
                          editable
                          onChange={(source) => setFeature(i, { source: source || undefined })}
                          className="sheet__short-input"
                        />
                        <RemoveButton
                          label={`Remove ${feature.name || 'feature'}`}
                          onClick={() => set({ features: sheet.features.filter((_, j) => j !== i) })}
                        />
                      </div>
                      <TextArea
                        label={`${feature.name} description`}
                        placeholder="Description"
                        value={feature.description}
                        editable
                        onChange={(description) => setFeature(i, { description })}
                      />
                    </>
                  ) : (
                    <>
                      <p className="feature__head">
                        <strong>{feature.name}</strong>
                        {feature.source && <span className="text-muted"> · {feature.source}</span>}
                      </p>
                      <TextArea
                        label="Description"
                        value={feature.description}
                        editable={false}
                        onChange={() => undefined}
                      />
                    </>
                  )}
                </li>
              ))}
            </ul>
            {edit && (
              <AddButton
                onClick={() => set({ features: [...sheet.features, { name: 'New feature', description: '' }] })}
              >
                Add feature
              </AddButton>
            )}
          </Card>
          {(edit || sheet.notes) && (
            <Card title="Notes">
              <TextArea
                label="Notes"
                value={sheet.notes ?? ''}
                editable={edit}
                onChange={(notes) => set({ notes: notes || undefined })}
              />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Identity({ sheet, edit, set }: { sheet: StatSheet; edit: boolean; set: (patch: Partial<StatSheet>) => void }) {
  const classes = sheet.classes ?? [];
  if (!edit) {
    const parts = [
      sheet.race,
      classes.map((c) => `${c.name} ${c.level}`).join(' / '),
      sheet.kind === 'creature' && sheet.challengeRating ? `CR ${sheet.challengeRating}` : '',
    ].filter(Boolean);
    return (
      <p className="sheet__subtitle text-muted">
        {parts.join(' · ') || (sheet.kind === 'creature' ? 'Creature' : 'Character')}
      </p>
    );
  }
  return (
    <div className="sheet__identity-edit">
      <label className="sheet__inline">
        <span className="text-muted">Kind</span>
        <select
          className="text-input"
          value={sheet.kind}
          onChange={(e) => set({ kind: e.target.value as StatSheet['kind'] })}
        >
          <option value="character">Character</option>
          <option value="creature">Creature</option>
        </select>
      </label>
      <TextField
        label="Race"
        placeholder="Race or type"
        value={sheet.race ?? ''}
        editable
        onChange={(race) => set({ race: race || undefined })}
        className="sheet__short-input"
      />
      {sheet.kind === 'creature' ? (
        <TextField
          label="Challenge rating"
          placeholder="CR, e.g. 1/4"
          value={sheet.challengeRating ?? ''}
          editable
          onChange={(challengeRating) => set({ challengeRating: challengeRating || undefined })}
          className="sheet__short-input"
        />
      ) : (
        <span className="sheet__classes">
          {classes.map((c, i) => (
            <span key={i} className="sheet__class">
              <TextField
                label="Class"
                value={c.name}
                editable
                onChange={(name) => set({ classes: classes.map((x, j) => (j === i ? { ...x, name } : x)) })}
                className="sheet__short-input"
              />
              <NumberField
                label={`${c.name} level`}
                value={c.level}
                min={1}
                max={20}
                editable
                onChange={(level) => set({ classes: classes.map((x, j) => (j === i ? { ...x, level } : x)) })}
              />
              <RemoveButton
                label={`Remove ${c.name || 'class'}`}
                onClick={() => set({ classes: classes.filter((_, j) => j !== i) })}
              />
            </span>
          ))}
          <AddButton onClick={() => set({ classes: [...classes, { name: 'Class', level: 1 }] })}>Class</AddButton>
        </span>
      )}
    </div>
  );
}

function Portrait({
  path,
  sheet,
  editable,
  onChange,
}: {
  path: string;
  sheet: StatSheet;
  editable: boolean;
  onChange: (portrait: string | undefined) => void;
}) {
  const url = usePortraitUrl(sheet.portrait);
  const [failed, setFailed] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enlarged, setEnlarged] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const initial = (sheet.name.trim()[0] ?? '?').toUpperCase();
  const showImage = url && failed !== url;
  const alt = `Portrait of ${sheet.name}`;

  const picture = showImage ? (
    <img src={url} alt={alt} onError={() => setFailed(url)} />
  ) : (
    <span className="portrait__initial" aria-hidden="true">
      {initial}
    </span>
  );

  if (!editable) {
    if (!showImage) return <div className="portrait">{picture}</div>;
    return (
      <>
        <button
          type="button"
          className="portrait portrait--button"
          title="Enlarge portrait"
          aria-label={`Enlarge portrait of ${sheet.name}`}
          onClick={() => setEnlarged(true)}
        >
          {picture}
        </button>
        <PortraitLightbox url={url} alt={alt} open={enlarged} onClose={() => setEnlarged(false)} />
      </>
    );
  }

  const remove = async () => {
    const old = sheet.portrait;
    if (!old) return;
    const deletes = old.startsWith('portraits/');
    if (
      deletes &&
      !(await confirm({
        title: 'Remove portrait?',
        message: `The image ${old} is deleted from the campaign folder, unless another sheet uses it.`,
        confirmLabel: 'Remove',
        danger: true,
      }))
    )
      return;
    onChange(undefined);
    if (deletes) await deleteUnusedPortrait(old, path);
  };

  return (
    <div className="portrait-edit">
      <button
        type="button"
        className="portrait portrait--button"
        title="Choose a portrait image"
        onClick={() => input.current?.click()}
      >
        {picture}
        <span className="portrait__overlay">
          <Icon name="image" size={20} label="Choose portrait" />
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label="Portrait image"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const old = sheet.portrait;
          try {
            setError(null);
            const next = await savePortrait(path, file);
            onChange(next);
            // The replaced image is no longer needed.
            if (old && old !== next) await deleteUnusedPortrait(old, path);
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      />
      {sheet.portrait && (
        <button type="button" className="text-button portrait__remove" onClick={() => void remove()}>
          Remove
        </button>
      )}
      {error && (
        <p className="sheet__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** The portrait at full size in a modal dialog. Escape, the close button or a click outside closes it. */
function PortraitLightbox({
  url,
  alt,
  open,
  onClose,
}: {
  url: string;
  alt: string;
  open: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="dialog portrait-lightbox"
      aria-label={alt}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {open && (
        <>
          <img src={url} alt={alt} className="portrait-lightbox__image" />
          <button type="button" className="icon-button portrait-lightbox__close" title="Close" onClick={onClose}>
            <Icon name="close" label="Close portrait" />
          </button>
        </>
      )}
    </dialog>
  );
}

/** Heroic inspiration: a star that is filled when the character has it. */
function Inspiration({
  value,
  editable,
  onChange,
}: {
  value: boolean;
  editable: boolean;
  onChange: (value: boolean) => void;
}) {
  const star = <Icon name="star" size={22} />;
  if (!editable)
    return (
      <span className={`inspiration${value ? ' inspiration--on' : ''}`} title={value ? 'Inspired' : 'No inspiration'}>
        {star}
        <span className="dice-roller__sr">{value ? 'Inspired' : 'No inspiration'}</span>
      </span>
    );
  return (
    <button
      type="button"
      className={`inspiration inspiration--button${value ? ' inspiration--on' : ''}`}
      aria-label="Inspiration"
      aria-pressed={value}
      title={value ? 'Inspired (click to use)' : 'No inspiration (click to gain)'}
      onClick={() => onChange(!value)}
    >
      {star}
    </button>
  );
}

/** Three success and three failure pips. Clicking a pip sets the count up to it, clicking the last one clears it. */
function DeathSavesTrack({
  saves,
  editable,
  onChange,
}: {
  saves: NonNullable<StatSheet['deathSaves']>;
  editable: boolean;
  onChange: (saves: NonNullable<StatSheet['deathSaves']>) => void;
}) {
  const row = (key: 'successes' | 'failures', name: string) => {
    const count = saves[key];
    return (
      <span
        className={`death-saves__row death-saves__row--${key}`}
        role="group"
        aria-label={`Death save ${key}: ${count} of 3`}
      >
        <span className="text-muted death-saves__label">{name}</span>
        {[0, 1, 2].map((i) => {
          const marked = i < count;
          return editable ? (
            <button
              key={i}
              type="button"
              className={`pip pip--${key}${marked ? ' pip--marked' : ''}`}
              aria-label={`${name} ${i + 1}`}
              aria-pressed={marked}
              onClick={() => onChange({ ...saves, [key]: marked && i === count - 1 ? i : i + 1 })}
            />
          ) : (
            <span key={i} className={`pip pip--${key}${marked ? ' pip--marked' : ''}`} />
          );
        })}
      </span>
    );
  };
  const status = saves.successes >= 3 ? 'Stable' : saves.failures >= 3 ? 'Dead' : null;
  return (
    <span className="death-saves">
      {row('successes', 'Successes')}
      {row('failures', 'Failures')}
      {status && (
        <strong className={`death-saves__status death-saves__status--${status.toLowerCase()}`}>{status}</strong>
      )}
      {editable && (saves.successes > 0 || saves.failures > 0) && (
        <button type="button" className="text-button" onClick={() => onChange({ successes: 0, failures: 0 })}>
          Reset
        </button>
      )}
    </span>
  );
}

const COIN_NAMES: Record<keyof Currency, string> = {
  cp: 'Copper',
  sp: 'Silver',
  ep: 'Electrum',
  gp: 'Gold',
  pp: 'Platinum',
};

/** Coins (live values) and the item list (edited in edit mode; quantities stay live). */
function EquipmentCard({
  sheet,
  edit,
  live,
  set,
}: {
  sheet: StatSheet;
  edit: boolean;
  live: boolean;
  set: (patch: Partial<StatSheet>) => void;
}) {
  const items = sheet.equipment ?? [];
  const currency: Currency = sheet.currency ?? { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
  const setItem = (i: number, patch: Partial<EquipmentItem>) =>
    set({ equipment: items.map((item, j) => (j === i ? { ...item, ...patch } : item)) });

  return (
    <Card title="Equipment">
      <ul className="coins" aria-label="Currency">
        {COIN_KEYS.map((key) => (
          <li key={key} className="coin">
            <span className="coin__name text-muted" title={COIN_NAMES[key]}>
              {key.toUpperCase()}
            </span>
            <NumberField
              label={`${COIN_NAMES[key]} pieces`}
              value={currency[key]}
              min={0}
              max={9999999}
              editable={live}
              onChange={(value) => set({ currency: { ...currency, [key]: value } })}
            />
          </li>
        ))}
      </ul>
      {items.length === 0 && !edit && <p className="text-muted sheet__empty">No items</p>}
      {items.length > 0 && (
        <ul className="items">
          {items.map((item, i) =>
            edit ? (
              <li key={i} className="item item--edit">
                <TextField label="Item name" value={item.name} editable onChange={(name) => setItem(i, { name })} />
                <span className="attack__field">
                  <span className="text-muted">Qty</span>
                  <NumberField
                    label={`${item.name} quantity`}
                    value={item.quantity ?? 1}
                    min={0}
                    max={99999}
                    editable
                    onChange={(quantity) => setItem(i, { quantity })}
                  />
                </span>
                <TextField
                  label={`${item.name} notes`}
                  placeholder="Notes"
                  value={item.notes ?? ''}
                  editable
                  onChange={(notes) => setItem(i, { notes: notes || undefined })}
                  className="item__notes"
                />
                <RemoveButton
                  label={`Remove ${item.name || 'item'}`}
                  onClick={() => set({ equipment: items.filter((_, j) => j !== i) })}
                />
              </li>
            ) : (
              <li key={i} className="item">
                <span className="item__name">{item.name}</span>
                {item.quantity !== undefined && (
                  <span className="item__qty">
                    <span className="text-muted">×</span>
                    <NumberField
                      label={`${item.name} quantity`}
                      value={item.quantity}
                      min={0}
                      max={99999}
                      editable={live}
                      onChange={(quantity) => setItem(i, { quantity })}
                    />
                  </span>
                )}
                {item.notes && <span className="item__notes text-muted">{item.notes}</span>}
              </li>
            ),
          )}
        </ul>
      )}
      {edit && (
        <AddButton onClick={() => set({ equipment: [...items, { name: 'New item', quantity: 1 }] })}>
          Add item
        </AddButton>
      )}
    </Card>
  );
}

/** Creatures: the number a saving throw or skill adds to its ability modifier (0 = not proficient). */
function CheckValue({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <span className={`check__value${value === 0 ? ' check__value--zero' : ''}`}>
      <NumberField label={label} value={value} min={-20} max={30} editable onChange={onChange} />
    </span>
  );
}

/** Proficiency marker: empty, proficient (filled) or expertise (double ring). Cycles on click in edit mode. */
function ProficiencyMark({
  level,
  editable,
  expertise = false,
  manual = false,
  label,
  onChange,
}: {
  level: 0 | 1 | 2;
  editable: boolean;
  expertise?: boolean;
  /** A manual value replaces the proficiency bonus; the mark gets a dashed ring. */
  manual?: boolean;
  label: string;
  onChange: (level: 0 | 1 | 2) => void;
}) {
  const text =
    (level === 2 ? 'expertise' : level === 1 ? 'proficient' : 'not proficient') + (manual ? ', manual value' : '');
  const mark = <span className={`prof prof--${level}${manual ? ' prof--manual' : ''}`} aria-hidden="true" />;
  if (!editable)
    return (
      <span className="prof-wrap" title={text}>
        {mark}
        <span className="dice-roller__sr">{text}</span>
      </span>
    );
  const next = ((level + 1) % (expertise ? 3 : 2)) as 0 | 1 | 2;
  return (
    <button
      type="button"
      className="prof-wrap prof-wrap--button"
      aria-label={`${label}: ${text}`}
      title={`${text} (click to change)`}
      onClick={() => onChange(next)}
    >
      {mark}
    </button>
  );
}

function SpellcastingCard({
  sheet,
  edit,
  live,
  set,
  who,
}: {
  sheet: StatSheet;
  edit: boolean;
  live: boolean;
  set: (patch: Partial<StatSheet>) => void;
  who: string;
}) {
  const sc = sheet.spellcasting;
  if (!sc) {
    if (!edit) return null;
    return (
      <Card title="Spellcasting">
        <AddButton onClick={() => set({ spellcasting: { ability: 'int', slots: [], spells: [] } })}>
          Add spellcasting
        </AddButton>
      </Card>
    );
  }
  const update = (patch: Partial<typeof sc>) => set({ spellcasting: { ...sc, ...patch } });
  const setSpell = (i: number, patch: Partial<Spell>) =>
    update({ spells: sc.spells.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const attack = spellAttackBonus(sheet, sc.ability);
  const levels = [...new Set(sc.spells.map((s) => s.level))].sort((a, b) => a - b);
  const slots = [...sc.slots].sort((a, b) => a.level - b.level);

  return (
    <Card title="Spellcasting">
      <div className="spell-stats">
        <span className="stat__inline">
          <span className="text-muted">Ability</span>
          {edit ? (
            <select
              className="text-input"
              aria-label="Spellcasting ability"
              value={sc.ability}
              onChange={(e) => update({ ability: e.target.value as AbilityKey })}
            >
              {ABILITY_ORDER.map((k) => (
                <option key={k} value={k}>
                  {ABILITY_NAMES[k]}
                </option>
              ))}
            </select>
          ) : (
            <strong>{ABILITY_NAMES[sc.ability]}</strong>
          )}
        </span>
        <span className="stat__inline">
          <span className="text-muted">Save DC</span>
          <strong>{spellSaveDc(sheet, sc.ability)}</strong>
        </span>
        <span className="stat__inline">
          <span className="text-muted">Attack</span>
          <Rollable dice={d20(attack)} label={`${who} · Spell attack`} name="Spell attack">
            {formatModifier(attack)}
          </Rollable>
        </span>
        {edit && <RemoveButton label="Remove spellcasting" onClick={() => set({ spellcasting: undefined })} />}
      </div>

      {(slots.length > 0 || edit) && (
        <div className="slots">
          <h4 className="sheet__subhead">Spell slots</h4>
          <ul className="slots__list">
            {slots.map((slot) => {
              const setSlot = (patch: Partial<typeof slot>) =>
                update({ slots: sc.slots.map((s) => (s.level === slot.level ? { ...s, ...patch } : s)) });
              return (
                <li key={slot.level} className="slot">
                  <span className="slot__level">Level {slot.level}</span>
                  <span
                    className="slot__pips"
                    role="group"
                    aria-label={`Level ${slot.level} slots: ${slot.max - slot.used} of ${slot.max} left`}
                  >
                    {Array.from({ length: slot.max }, (_, i) => {
                      const used = i < slot.used;
                      return live ? (
                        <button
                          key={i}
                          type="button"
                          className={`pip${used ? ' pip--used' : ''}`}
                          aria-label={used ? `Restore a level ${slot.level} slot` : `Use a level ${slot.level} slot`}
                          aria-pressed={used}
                          onClick={() => setSlot({ used: used ? i : i + 1 })}
                        />
                      ) : (
                        <span key={i} className={`pip${used ? ' pip--used' : ''}`} />
                      );
                    })}
                  </span>
                  {edit && (
                    <>
                      <NumberField
                        label={`Level ${slot.level} slots`}
                        value={slot.max}
                        min={0}
                        max={9}
                        editable
                        onChange={(max) => setSlot({ max, used: Math.min(slot.used, max) })}
                      />
                      <RemoveButton
                        label={`Remove level ${slot.level} slots`}
                        onClick={() => update({ slots: sc.slots.filter((s) => s.level !== slot.level) })}
                      />
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          {edit && slots.length < 9 && (
            <AddButton
              onClick={() => {
                const level = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((l) => !sc.slots.some((s) => s.level === l))!;
                update({ slots: [...sc.slots, { level, max: 2, used: 0 }] });
              }}
            >
              Add slot level
            </AddButton>
          )}
        </div>
      )}

      <div className="spells">
        {edit ? (
          <ul className="spells__list">
            {sc.spells.map((spell, i) => (
              <li key={i} className="spell spell--edit">
                <div className="spell__head">
                  <TextField
                    label="Spell name"
                    value={spell.name}
                    editable
                    onChange={(name) => setSpell(i, { name })}
                  />
                  <span className="attack__field">
                    <span className="text-muted">Level</span>
                    <NumberField
                      label={`${spell.name} level`}
                      value={spell.level}
                      min={0}
                      max={9}
                      editable
                      onChange={(level) => setSpell(i, { level })}
                    />
                  </span>
                  <TextField
                    label={`${spell.name} damage`}
                    placeholder="Roll, e.g. 8d6"
                    value={spell.damage ?? ''}
                    invalid={!!spell.damage && !parseNotation(spell.damage).ok}
                    editable
                    onChange={(damage) => setSpell(i, { damage: damage || undefined })}
                    className="sheet__short-input"
                  />
                  <RemoveButton
                    label={`Remove ${spell.name || 'spell'}`}
                    onClick={() => update({ spells: sc.spells.filter((_, j) => j !== i) })}
                  />
                </div>
                <TextArea
                  label={`${spell.name} description`}
                  placeholder="Description"
                  value={spell.description ?? ''}
                  editable
                  onChange={(description) => setSpell(i, { description: description || undefined })}
                />
              </li>
            ))}
          </ul>
        ) : (
          levels.map((level) => (
            <div key={level} className="spells__level">
              <h4 className="sheet__subhead">{SPELL_LEVEL_NAMES[level]}</h4>
              <ul className="spells__list">
                {sc.spells
                  .filter((s) => s.level === level)
                  .map((spell, i) => (
                    <li key={i} className="spell">
                      <details>
                        <summary>
                          <Icon name="chevron-right" size={12} className="icon spell__chevron" />
                          <span className="spell__name">{spell.name}</span>
                        </summary>
                        {spell.description ? (
                          <p className="sheet__prose">{spell.description}</p>
                        ) : (
                          <p className="text-muted">No description</p>
                        )}
                      </details>
                      {spell.damage && (
                        <RollableNotation notation={spell.damage} label={`${who} · ${spell.name}`} name={spell.name} />
                      )}
                    </li>
                  ))}
              </ul>
            </div>
          ))
        )}
        {!edit && sc.spells.length === 0 && <p className="text-muted sheet__empty">No spells</p>}
        {edit && (
          <AddButton onClick={() => update({ spells: [...sc.spells, { name: 'New spell', level: 1 }] })}>
            Add spell
          </AddButton>
        )}
      </div>
    </Card>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card" aria-label={title}>
      <h3 className="card__title">{title}</h3>
      {children}
    </section>
  );
}

function Stat({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`stat${wide ? ' stat--wide' : ''}`}>
      <span className="stat__label">{label}</span>
      <span className="stat__value">{children}</span>
    </div>
  );
}
