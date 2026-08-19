/**
 * Shared view helpers.
 *
 * `placeholderView()` builds the standard Stage-1 page container: a real,
 * routed, accessible page that states plainly what is not built yet.
 * It deliberately renders NO sample data and NO non-functional controls.
 */

import { el } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { PHASES } from '../config/app.config.js';

export function pageHead({ title, description, actions = null, eyebrow = null }) {
  return el('header.page-head', {}, [
    el('div.page-head__text', {}, [
      eyebrow ? el('p.t-eyebrow', { text: eyebrow }) : null,
      el('h1.page-head__title', { text: title }),
      description ? el('p.page-head__desc', { text: description }) : null,
    ]),
    actions ? el('div.u-row', {}, actions) : null,
  ]);
}

export function section(label, children, actions = null) {
  return el('section.section', {}, [
    el('div.section__head', {}, [
      el('h2.t-eyebrow', { text: label }),
      actions,
    ]),
    ...(Array.isArray(children) ? children : [children]),
  ]);
}

export function emptyState({ iconName = 'info', title, text, children = null }) {
  return el('div.empty', {}, [
    el('div.empty__icon', { 'aria-hidden': 'true' }, [icon(iconName)]),
    el('p.empty__title', { text: title }),
    el('p.empty__text', { text }),
    children,
  ]);
}

/**
 * Standard placeholder page container.
 * @param {object} config
 * @param {string} config.title
 * @param {string} config.description
 * @param {string} config.icon
 * @param {number} config.phase        which build phase implements this page
 * @param {string[]} config.scope      what the page will own (plain text list)
 */
export function placeholderView(config) {
  const { title, description, icon: iconName, phase, scope = [] } = config;

  return {
    title,
    render() {
      return el('section', { 'aria-labelledby': 'view-title' }, [
        pageHead({ title, description }),

        emptyState({
          iconName,
          title: 'Not implemented yet',
          text:
            `This page container is live and routed, but the ${title.toLowerCase()} feature ` +
            `itself is scheduled for Phase ${phase} — ${PHASES[phase]}. ` +
            'Nothing is faked here: no sample records, no placeholder controls.',
        }),

        scope.length
          ? section(
              'Planned scope',
              el('div.card', {}, [
                el(
                  'ul',
                  { class: 'u-stack', style: { gap: 'var(--sp-3)' } },
                  scope.map((item) =>
                    el('li.u-row', { style: { alignItems: 'flex-start' } }, [
                      el('span', {
                        'aria-hidden': 'true',
                        style: {
                          flex: 'none',
                          width: '5px',
                          height: '5px',
                          marginTop: '9px',
                          borderRadius: '999px',
                          background: 'var(--c-accent)',
                        },
                      }),
                      el('span.t-sm', { text: item }),
                    ])
                  )
                ),
              ])
            )
          : null,
      ]);
    },
  };
}

/** Give the routed <h1> a stable id for aria-labelledby. */
export function tagHeading(node) {
  const h1 = node.querySelector('h1');
  if (h1 && !h1.id) h1.id = 'view-title';
  return node;
}
