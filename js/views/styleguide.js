/**
 * Design system reference — a live catalogue of the tokens and components
 * that later phases must reuse. Not part of the product navigation; reachable
 * from Settings and at #/styleguide. Every control here is functional.
 */

import { el, uid } from '../core/dom.js';
import { icon, iconNames } from '../core/icons.js';
import { createModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { emptyState, pageHead, section } from './_shared.js';
import { probeGlass } from '../core/nova.js';
import { springCurve, springProfile, travel } from '../core/nova-motion.js';

const swatch = (varName, label) =>
  el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } }, [
    el('div', {
      style: {
        height: '48px',
        borderRadius: 'var(--r-md)',
        background: `var(${varName})`,
        border: '1px solid var(--border)',
      },
      'aria-hidden': 'true',
    }),
    el('p.t-sm', { text: label }),
    el('p.hint.t-mono', { text: varName }),
  ]);

function colours() {
  return el(
    'div.grid',
    { style: { gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' } },
    [
      swatch('--bg', 'Background'),
      swatch('--surface-1', 'Surface 1'),
      swatch('--surface-2', 'Surface 2'),
      swatch('--surface-3', 'Surface 3'),
      swatch('--c-accent', 'Accent'),
      swatch('--ok', 'Success'),
      swatch('--warn', 'Warning'),
      swatch('--danger', 'Danger'),
    ]
  );
}

function typeScale() {
  const rows = [
    ['t-display', 'Display — greeting'],
    ['t-h1', 'Heading 1 — page title'],
    ['t-h2', 'Heading 2 — modal title'],
    ['t-h3', 'Heading 3 — card title'],
    ['t-body', 'Body — default paragraph text at 15px'],
    ['t-sm', 'Small — secondary text'],
    ['t-eyebrow', 'Eyebrow — section label'],
  ];
  return el(
    'div.card.u-stack',
    {},
    rows.map(([cls, text]) => el(`p.${cls}`, { text }))
  );
}

function buttons() {
  return el('div.card.u-stack', {}, [
    el('div.u-row', { style: { flexWrap: 'wrap' } }, [
      el('button.btn.btn--primary', { type: 'button' }, [icon('plus', { class: 'btn__icon' }), 'Primary']),
      el('button.btn.btn--secondary', { type: 'button', text: 'Secondary' }),
      el('button.btn.btn--ghost', { type: 'button', text: 'Ghost' }),
      el('button.btn.btn--danger', { type: 'button', text: 'Danger' }),
      el('button.btn.btn--primary', { type: 'button', text: 'Disabled', disabled: true }),
    ]),
    el('div.u-row', { style: { flexWrap: 'wrap' } }, [
      el('button.btn.btn--secondary.btn--sm', { type: 'button', text: 'Small' }),
      el('button.icon-btn', { type: 'button', 'aria-label': 'Add' }, [icon('plus')]),
      el('span.chip', { text: 'Chip' }),
      el('span.chip.chip--accent', { text: 'Accent' }),
      el('span.chip.chip--ok', { text: 'On track' }),
      el('span.chip.chip--warn', { text: 'At risk' }),
    ]),
  ]);
}

function inputs() {
  const textId = uid('sg-text');
  const selectId = uid('sg-select');
  const areaId = uid('sg-area');
  const checkId = uid('sg-check');

  return el('div.card', {}, [
    el('div.field', {}, [
      el('label.label', { for: textId, text: 'Text input' }),
      el('input.input', { id: textId, type: 'text', placeholder: 'Placeholder text' }),
      el('p.hint', { text: 'Hint text explaining the field.' }),
    ]),
    el('div.field', {}, [
      el('label.label', { for: selectId, text: 'Select' }),
      el('select.select', { id: selectId }, [
        el('option', { text: 'Option one' }),
        el('option', { text: 'Option two' }),
      ]),
    ]),
    el('div.field', {}, [
      el('label.label', { for: areaId, text: 'Textarea' }),
      el('textarea.textarea', { id: areaId, placeholder: 'Longer text…' }),
    ]),
    el('div.field', {}, [
      el('label.check', { for: checkId }, [
        el('input.check__input', { id: checkId, type: 'checkbox' }),
        el('span', { text: 'Checkbox with a real label' }),
      ]),
    ]),
  ]);
}

function overlays() {
  const openModal = el('button.btn.btn--secondary', { type: 'button', text: 'Open modal' });
  openModal.addEventListener('click', () => {
    const modal = createModal({
      title: 'Example modal',
      description: 'Native <dialog>: focus trapped, Escape closes, backdrop click closes.',
      body: el('p.t-sm', {
        text:
          'Feature modals in later phases (add task, add subject, log attendance) are built ' +
          'from this same primitive.',
      }),
      actions: [
        { label: 'Cancel', variant: 'ghost', value: 'cancel' },
        {
          label: 'Confirm',
          variant: 'primary',
          value: 'confirm',
          autofocus: true,
          onClick: () => toast('Modal confirmed.', { variant: 'ok' }),
        },
      ],
    });
    modal.open();
  });

  const toastBtn = el('button.btn.btn--ghost', { type: 'button', text: 'Show toast' });
  toastBtn.addEventListener('click', () => toast('This is a toast notification.'));

  return el('div.card.u-row', { style: { flexWrap: 'wrap' } }, [openModal, toastBtn]);
}

function iconGrid() {
  return el(
    'div.card.grid',
    { style: { gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))', gap: 'var(--sp-4)' } },
    iconNames().map((name) =>
      el('div', { style: { display: 'grid', justifyItems: 'center', gap: 'var(--sp-2)' } }, [
        el('span', { style: { color: 'var(--text-2)' } }, [icon(name, { size: 22 })]),
        el('span.hint', { text: name }),
      ])
    )
  );
}


/* ==========================================================================
   NOVA foundations (Phase 6, M6.1)

   A live reference for the Nova token layer. Everything below is drawn with
   inline styles that read `css/nova-tokens.css` directly, so this section can
   show the language without shipping a single component rule — M6.1 changes
   no component appearance.
   ========================================================================== */

const NOVA_INK = ['--nova-ink-0', '--nova-ink-1', '--nova-ink-2', '--nova-ink-3'];
const NOVA_SURFACE = ['--nova-surface-0', '--nova-surface-1', '--nova-surface-2', '--nova-surface-3'];
const NOVA_TINT = ['--nova-tint-soft', '--nova-tint-base', '--nova-tint-strong'];
const NOVA_ELEV = ['--nova-elev-1', '--nova-elev-2', '--nova-elev-3', '--nova-elev-4'];
const NOVA_RADIUS = ['--nova-radius-xs', '--nova-radius-sm', '--nova-radius-md',
  '--nova-radius-lg', '--nova-radius-xl', '--nova-radius-pill'];
const NOVA_BLUR = ['--nova-glass-blur-sm', '--nova-glass-blur-md', '--nova-glass-blur-lg'];
const NOVA_DUR = ['--nova-dur-1', '--nova-dur-2', '--nova-dur-3', '--nova-dur-4', '--nova-dur-5'];
const NOVA_SPRING = ['--nova-spring-snap', '--nova-spring-glide', '--nova-spring-settle'];
const NOVA_STATUS = ['--nova-status-ok', '--nova-status-warn', '--nova-status-danger'];

const novaGrid = (min, children) =>
  el('div.grid', { style: { gridTemplateColumns: `repeat(auto-fill, minmax(${min}, 1fr))` } }, children);

const novaTile = (varName, label, style) =>
  el('div.nova-token', { 'data-token': varName, style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } }, [
    el('div', { style, 'aria-hidden': 'true' }),
    el('p.t-sm', { text: label }),
    el('p.hint.t-mono', { text: varName }),
  ]);

function novaInk() {
  return el('div.card.u-stack', { style: { background: 'var(--nova-surface-1)', gap: 'var(--sp-3)' } },
    NOVA_INK.map((token, i) =>
      el('p.nova-token', {
        'data-token': token,
        style: { color: `var(${token})`, fontSize: i === 0 ? 'var(--fs-h3)' : 'var(--fs-body)' },
        text: `${['Heading', 'Body copy', 'Meta and secondary', 'Disabled / hairline'][i]} — ${token}`,
      })
    ));
}

const novaSurfaces = () =>
  novaGrid('130px', NOVA_SURFACE.map((token, i) =>
    novaTile(token, `Surface ${i}`, {
      height: '56px',
      background: `var(${token})`,
      borderRadius: 'var(--nova-radius-md)',
      border: '1px solid var(--nova-glass-border)',
    })));

/** Tints are translucent by definition, so they are shown over a substrate. */
const novaTints = () =>
  novaGrid('130px', NOVA_TINT.map((token) =>
    novaTile(token, token.replace('--nova-tint-', 'Tint '), {
      height: '56px',
      background: `linear-gradient(var(${token}), var(${token})), var(--nova-surface-0)`,
      borderRadius: 'var(--nova-radius-md)',
      border: '1px solid var(--nova-glass-border)',
      boxShadow: `inset 0 1px 0 var(--nova-glass-highlight-top)`,
    })));

const novaElevation = () =>
  novaGrid('130px', NOVA_ELEV.map((token, i) =>
    novaTile(token, `Elevation ${i + 1}`, {
      height: '56px',
      background: 'var(--nova-surface-1)',
      borderRadius: 'var(--nova-radius-md)',
      boxShadow: `var(${token})`,
    })));

const novaRadii = () =>
  novaGrid('130px', NOVA_RADIUS.map((token) =>
    novaTile(token, token.replace('--nova-radius-', 'Radius '), {
      height: '56px',
      background: 'var(--nova-surface-2)',
      border: '1px solid var(--nova-glass-border)',
      borderRadius: `var(${token})`,
    })));

/** Blur ceilings, shown over readable text so the cost is visible, not implied. */
const novaBlur = () =>
  novaGrid('160px', NOVA_BLUR.map((token) =>
    novaTile(token, token.replace('--nova-glass-blur-', 'Blur '), {
      position: 'relative',
      height: '56px',
      borderRadius: 'var(--nova-radius-md)',
      border: '1px solid var(--nova-glass-border)',
      background: `linear-gradient(var(--nova-tint-base), var(--nova-tint-base))`,
      backdropFilter: `saturate(var(--nova-glass-sat)) blur(var(${token}))`,
      WebkitBackdropFilter: `saturate(var(--nova-glass-sat)) blur(var(${token}))`,
      boxShadow: 'inset 0 1px 0 var(--nova-glass-highlight-top), inset 0 -1px 0 var(--nova-glass-highlight-edge)',
    })));

const novaMotion = () =>
  el('div.card', {}, [
    el('div.list', {}, [
      ...NOVA_DUR.map((token) =>
        el('div.list__row.nova-token', { 'data-token': token, style: { paddingInline: '0' } }, [
          el('span.t-sm.u-grow', { text: token.replace('--nova-', '') }),
          el('span.t-sm.t-mono.t-muted', { style: { '--probe': `var(${token})` }, text: token }),
        ])),
      ...NOVA_SPRING.map((token) =>
        el('div.list__row.nova-token', { 'data-token': token, style: { paddingInline: '0' } }, [
          el('span.t-sm.u-grow', { text: token.replace('--nova-spring-', 'spring / ') }),
          el('span.t-sm.t-mono.t-muted', { text: token }),
        ])),
    ]),
    el('p.hint', {
      style: { marginTop: 'var(--sp-3)' },
      text: 'Durations collapse to 0ms and springs become linear under reduced motion — the tokens enforce it, not each component.',
    }),
  ]);

const novaStatus = () =>
  novaGrid('130px', NOVA_STATUS.map((token) =>
    novaTile(token, token.replace('--nova-status-', 'Status '), {
      height: '56px',
      background: `var(${token})`,
      borderRadius: 'var(--nova-radius-md)',
    })));

function novaFoundations() {
  return el('div.u-stack', { id: 'nova-foundations', style: { gap: 'var(--sp-6)' } }, [
    el('p.t-sm', {
      text:
        'Nova is monochrome by construction: every neutral token is achromatic, and colour is ' +
        'reserved for status. Glass gets its appearance from translucency, blur, depth and light.',
    }),
    el('div', {}, [el('p.t-eyebrow', { text: 'Ink ramp' }), novaInk()]),
    el('div', {}, [el('p.t-eyebrow', { text: 'Surfaces' }), novaSurfaces()]),
    el('div', {}, [el('p.t-eyebrow', { text: 'Glass tints' }), novaTints()]),
    el('div', {}, [el('p.t-eyebrow', { text: 'Blur ceilings' }), novaBlur()]),
    el('div', {}, [el('p.t-eyebrow', { text: 'Elevation' }), novaElevation()]),
    el('div', {}, [el('p.t-eyebrow', { text: 'Radii' }), novaRadii()]),
    el('div', {}, [el('p.t-eyebrow', { text: 'Motion' }), novaMotion()]),
    el('div', {}, [el('p.t-eyebrow', { text: 'Status (the only colour in Nova)' }), novaStatus()]),
  ]);
}


/* ==========================================================================
   NOVA materials (Phase 6, M6.2)

   The five tiers rendered over a deliberately busy monochrome backdrop, so
   the blur, depth and edge treatment can be judged — and measured — rather
   than taken on trust. Nothing here restyles a product component.
   ========================================================================== */

const NOVA_TIERS = [
  { id: 'chrome', cls: 'nova-glass--chrome', label: 'T0 — Chrome',
    note: 'App bar, bottom bar, sidebar. Real backdrop blur (md), lightest tint, shallow depth.' },
  { id: 'overlay', cls: 'nova-glass--overlay', label: 'T1 — Overlay',
    note: 'Dialogs, sheets, menus, toasts. Strongest blur (lg) and the deepest shadow.' },
  { id: 'raised', cls: 'nova-glass--raised', label: 'T2 — Raised',
    note: 'Cards and list rows. Tint and depth only — never backdrop blur, because these repeat.' },
  { id: 'inset', cls: 'nova-glass--inset', label: 'T3 — Inset',
    note: 'Inputs, selects, segmented tracks. Pressed in: inner shade, rim light, no elevation.' },
  { id: 'bubble', cls: 'nova-glass--bubble', label: 'T4 — Bubble',
    note: 'The navigation selection object. The only element allowed to refract its backdrop.' },
];

/** Monochrome shapes and text behind the glass, so blur has something to do. */
function novaBackdrop() {
  const shape = (size, top, left, opacity) =>
    el('span', {
      'aria-hidden': 'true',
      style: {
        position: 'absolute', top, left, width: size, height: size,
        borderRadius: 'var(--nova-radius-pill)',
        background: 'var(--nova-ink-3)', opacity: String(opacity),
      },
    });

  return el('div.nova-backdrop', {
    'aria-hidden': 'true',
    style: {
      position: 'absolute', inset: '0', overflow: 'hidden',
      borderRadius: 'var(--nova-radius-lg)', background: 'var(--nova-surface-0)',
    },
  }, [
    shape('120px', '-30px', '8%', 0.28),
    shape('64px', '40%', '62%', 0.22),
    shape('180px', '55%', '-40px', 0.16),
    el('p', {
      style: {
        position: 'absolute', inset: 'auto 12px 10px 12px', margin: '0',
        color: 'var(--nova-ink-2)', fontSize: 'var(--fs-2xs)',
        letterSpacing: 'var(--ls-caps)', textTransform: 'uppercase',
      },
      text: 'content behind the glass',
    }),
  ]);
}

function novaTier(tier) {
  return el('div.nova-tier', { 'data-tier': tier.id, style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } }, [
    el('div', { style: { position: 'relative', minHeight: '132px', padding: 'var(--sp-3)' } }, [
      novaBackdrop(),
      el(`div.nova-glass.${tier.cls}`, {
        'data-nova-sample': tier.id,
        style: {
          position: 'relative', margin: 'var(--sp-4) var(--sp-3)',
          padding: 'var(--sp-3) var(--sp-4)', minHeight: '56px',
          display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '2px',
        },
      }, [
        el('span', { style: { color: 'var(--nova-ink-0)', fontWeight: 'var(--fw-semibold)' }, text: tier.label }),
        el('span', { style: { color: 'var(--nova-ink-2)', fontSize: 'var(--fs-xs)' }, text: 'Readable over glass' }),
      ]),
    ]),
    el('p.hint', { text: tier.note }),
  ]);
}

function novaMaterials() {
  return el('div.u-stack', { id: 'nova-materials', style: { gap: 'var(--sp-5)' } }, [
    el('p.t-sm', {
      text:
        'Five tiers, one recipe: translucent surface, blur where it is affordable, inner highlight, ' +
        'inner shade, one hairline edge, then depth. Budget: at most three blurred layers on screen, ' +
        '24px blur ceiling, no blur on repeated rows, refraction on exactly one element.',
    }),
    el('div.grid', { style: { gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' } },
      NOVA_TIERS.map(novaTier)),
    el('p.hint', { id: 'nova-capabilities', text: 'Engine capabilities are reported here at runtime.' }),
  ]);
}

/* --------------------------------------------------------------------------
   Nova motion reference (M6.6)
   Every role in the system, named, timed and demonstrable. The demo runs the
   same engine the product runs — no separate copy of the physics.
   -------------------------------------------------------------------------- */
const NOVA_ROLES = [
  ['--nova-motion-feedback', 'Feedback', 'press and release: buttons, pills, checkboxes'],
  ['--nova-motion-control', 'Control', 'hover, tint, toggle, selection ink'],
  ['--nova-motion-state', 'State', 'switches, tracks, toasts leaving'],
  ['--nova-motion-pop', 'Pop', 'menus and popovers arriving'],
  ['--nova-motion-travel', 'Travel', 'views, scrims, progress fills, overlays leaving'],
  ['--nova-motion-arrive', 'Arrive', 'something lands: tick, thumb, glyph, toast'],
  ['--nova-motion-surface', 'Surface', 'the navigation drawer'],
  ['--nova-motion-present', 'Present', 'sheet and dialog entrance'],
];

function novaRoleRow([name, label, use]) {
  return el('div.list__row', {}, [
    el('div.u-grow', {}, [
      el('p.t-sm', { text: label }),
      el('p.hint', { text: use }),
    ]),
    el('p.hint.t-mono', { 'data-nova-role': name, text: name }),
  ]);
}

function novaSpringCard(preset) {
  return el('div.card.u-stack', { 'data-nova-spring': preset, style: { gap: 'var(--sp-2)' } }, [
    el('p.t-sm', { text: preset }),
    el('p.hint', { 'data-nova-spring-readout': preset, text: 'measured at runtime' }),
    el('div', {
      style: {
        height: '3px',
        borderRadius: 'var(--nova-radius-pill)',
        background: 'var(--nova-tint-strong)',
      },
      'data-nova-spring-track': preset,
      'aria-hidden': 'true',
    }),
  ]);
}

function novaMotionReference() {
  return el('div.u-stack', { id: 'nova-motion', style: { gap: 'var(--sp-5)' } }, [
    el('p.t-sm', {
      text:
        'Motion answers one of three questions: where did this come from, where did it go, ' +
        'did my tap register. Roles pair a duration token with a spring; nothing in the product ' +
        'picks a raw number. Reduced motion removes all of it and the interface still works.',
    }),
    el('div.list', {}, NOVA_ROLES.map(novaRoleRow)),
    el('div.grid', { style: { gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' } },
      ['snap', 'glide', 'settle'].map(novaSpringCard)),
    el('button.btn.btn--secondary', {
      type: 'button',
      id: 'nova-motion-demo',
      text: 'Run the travel spring',
      style: { alignSelf: 'flex-start' },
    }),
    el('div', {
      id: 'nova-motion-stage',
      style: {
        position: 'relative',
        height: '44px',
        borderRadius: 'var(--nova-radius-lg)',
        background: 'var(--nova-surface-3)',
        overflow: 'hidden',
      },
    }, [
      el('span.nova-glass.nova-glass--bubble', {
        id: 'nova-motion-object',
        'aria-hidden': 'true',
        style: {
          position: 'absolute',
          top: '5px',
          left: '0',
          width: '64px',
          height: '34px',
          borderRadius: 'var(--nova-radius-md)',
        },
      }),
    ]),
    el('p.hint', {
      text:
        'The object above is moved by js/core/nova-motion.js: a damped spring integrated at ' +
        '240 Hz, sampled to keyframes, stretched by its own velocity and capped by --nova-overshoot.',
    }),
  ]);
}

/* --------------------------------------------------------------------------
   Nova typography reference (M6.7)
   Apple's eleven text styles as Nova implements them, then the semantic roles
   built from them. Rendered live, so what you read here is what the product
   uses — there is no second copy of the scale.
   -------------------------------------------------------------------------- */
const NOVA_TEXT_STYLES = [
  ['large-title', 'Large Title', 'the biggest thing Nova will ever set'],
  ['title-1', 'Title 1', 'page titles'],
  ['title-2', 'Title 2', 'major section breaks, note headings'],
  ['title-3', 'Title 3', 'dialog and sheet titles, empty states'],
  ['headline', 'Headline', 'body size at semibold — a heading inside content'],
  ['body', 'Body', 'the platform default: 1rem'],
  ['callout', 'Callout', 'card titles, buttons, menu items'],
  ['subheadline', 'Subheadline', 'field labels, filter pills, toasts'],
  ['footnote', 'Footnote', 'metadata, hints, validation'],
  ['caption', 'Caption', 'counts, chips, tooltips'],
  ['caption-2', 'Caption 2', 'the legibility floor — 11px'],
];

const NOVA_TEXT_ROLES = [
  ['page-title', 'title-1 · bold · ink-0'],
  ['page-subtitle', 'callout · regular · ink-2'],
  ['section-title', 'headline · semibold · ink-0'],
  ['card-title', 'callout · semibold · ink-0'],
  ['secondary-label', 'subheadline · regular · ink-2'],
  ['metadata', 'footnote · regular · ink-2'],
  ['statistic', 'title-1 · semibold · tabular'],
  ['statistic-label', 'footnote · medium · ink-2'],
  ['button-label', 'callout · semibold'],
  ['input-label', 'subheadline · medium · ink-1'],
  ['input-value', 'body · regular · ink-0'],
  ['navigation-label', '11px fixed · medium — does not scale'],
  ['empty-state-title', 'title-3 · semibold'],
  ['empty-state-body', 'callout · regular · ink-2'],
  ['dialog-title', 'title-3 · semibold'],
  ['dialog-body', 'callout · regular · ink-2'],
  ['menu-item', 'callout · regular'],
  ['toast', 'subheadline · medium'],
  ['tooltip', 'caption · regular'],
  ['eyebrow', 'caption-2 · semibold · uppercase'],
];

function novaTypeSpecimen([name, label, use]) {
  return el('div.list__row', { 'data-nova-style': name }, [
    el('div.u-grow', {}, [
      el('p', { class: `nova-text nova-text--${name}`, text: label }),
      el('p.hint', { text: use }),
    ]),
    el('p.hint.t-numeric', { 'data-nova-style-readout': name, text: '—' }),
  ]);
}

function novaTypography() {
  return el('div.u-stack', { id: 'nova-typography', style: { gap: 'var(--sp-5)' } }, [
    el('p.t-sm', {
      text:
        'One family — the platform\u2019s own, never downloaded. Eleven text styles, four weights, ' +
        'and a ladder anchored on 1rem so it moves with the reader\u2019s browser text setting. ' +
        'Hierarchy comes from size, weight and ink together; nothing is solved by making text bold.',
    }),
    el('div.list', {}, NOVA_TEXT_STYLES.map(novaTypeSpecimen)),
    el('p.t-eyebrow', { text: 'Semantic roles' }),
    el('div.grid', { style: { gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' } },
      NOVA_TEXT_ROLES.map(([role, spec]) => el('div', { 'data-nova-role': role }, [
        el('p.t-sm', { text: role }),
        el('p.hint', { text: spec }),
      ]))),
    el('p.hint', { id: 'nova-font-readout', text: 'Resolved font stack is reported here at runtime.' }),
  ]);
}

export default {
  title: 'Design system',

  onMount(node) {
    /* Nova typography reference: report the resolved metrics, not the intent. */
    for (const [name] of NOVA_TEXT_STYLES) {
      const readout = node.querySelector(`[data-nova-style-readout="${name}"]`);
      const specimen = node.querySelector(`[data-nova-style="${name}"] .nova-text--${name}`);
      if (!readout || !specimen) continue;
      const cs = window.getComputedStyle(specimen);
      const size = parseFloat(cs.fontSize);
      const leading = parseFloat(cs.lineHeight);
      /* A reference surface must never invent a number. Where the engine
         cannot report a metric — a non-visual runtime, a detached node — say
         so with a dash rather than printing NaN at the reader. */
      readout.textContent = Number.isFinite(size)
        ? `${Math.round(size * 100) / 100}px · ${cs.fontWeight || '—'} · ` +
          (Number.isFinite(leading) ? `${Math.round((leading / size) * 100) / 100}` : '—')
        : 'not measurable here';
    }
    const fontReadout = node.querySelector('#nova-font-readout');
    if (fontReadout) {
      const stack = window.getComputedStyle(document.body).fontFamily;
      fontReadout.textContent = stack
        ? `Resolved stack: ${stack}`
        : 'Resolved stack: not reported by this engine';
    }

    /* Nova motion reference: report what the engine actually computed. */
    for (const preset of ['snap', 'glide', 'settle']) {
      const readout = node.querySelector(`[data-nova-spring-readout="${preset}"]`);
      if (!readout) continue;
      const profile = springProfile(preset);
      const curve = springCurve(preset);
      const peak = curve.progress.reduce((max, value) => Math.max(max, value), 0);
      readout.textContent =
        `k ${profile.stiffness} · c ${profile.damping} · zeta ${profile.zeta.toFixed(2)} · ` +
        `${curve.duration}ms · overshoot ${((peak - 1) * 100).toFixed(1)}%`;
    }

    const demo = node.querySelector('#nova-motion-demo');
    const object = node.querySelector('#nova-motion-object');
    const stage = node.querySelector('#nova-motion-stage');
    if (demo && object && stage) {
      let atStart = true;
      demo.addEventListener('click', () => {
        const span = Math.max(0, stage.getBoundingClientRect().width - object.offsetWidth);
        const from = atStart ? 0 : span;
        const to = atStart ? span : 0;
        atStart = !atStart;
        travel(object, { from, to, distanceRatio: span ? (to - from) / span : 0 });
      });
    }

    const target = node.querySelector('#nova-capabilities');
    if (!target) return;
    const root = document.documentElement;
    const caps = probeGlass();
    target.textContent =
      `Engine: backdrop-filter ${caps.backdrop ? 'yes' : 'no'} · ` +
      `SVG filter in backdrop ${caps.filterUrl ? 'yes' : 'no'} · ` +
      `glass ${root.dataset.novaGlass || 'unset'} · refraction ${root.dataset.novaRefraction || 'unset'}` +
      (caps.memory ? ` · reported memory ${caps.memory}GB` : '');
  },

  render() {
    return el('section', {}, [
      pageHead({
        eyebrow: 'Reference',
        title: 'Design system',
        description:
          'Tokens and components available to every feature phase. Change a token in ' +
          'css/tokens.css and everything below updates.',
      }),
      section('Colour tokens', colours()),
      section('Typography', typeScale()),
      section('Buttons & chips', buttons()),
      section('Form controls', inputs()),
      section('Overlays', overlays()),
      section('Progress', el('div.card.u-stack', {}, [
        el('div.progress', { role: 'progressbar', 'aria-valuenow': '62', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': 'Example progress' }, [
          el('div.progress__bar', { style: { width: '62%' } }),
        ]),
        el('p.hint', { text: 'Used later by attendance, goals and exam revision.' }),
      ])),
      section('Empty state', emptyState({
        iconName: 'layers',
        title: 'Empty state pattern',
        text: 'Used wherever a module has no data yet, instead of inventing sample records.',
      })),
      section('Icons', iconGrid()),
      section('Nova foundations (Phase 6)', novaFoundations()),
      section('Nova materials (Phase 6)', novaMaterials()),
      section('Nova typography (Phase 6)', novaTypography()),
      section('Nova motion (Phase 6)', novaMotionReference()),
    ]);
  },
};
