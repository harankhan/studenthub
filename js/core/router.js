/**
 * Hash-based router.
 *
 * Why hash routing: the app must be deployable to GitHub Pages, which serves
 * static files only and cannot rewrite unknown paths to index.html. Hash URLs
 * (`#/tasks`) are handled entirely in the browser, so every route is
 * deep-linkable, refresh-safe and back/forward-safe with no server config —
 * including under a project sub-path such as /studenthub/.
 *
 * View module contract (see js/views/*.js):
 *   export default {
 *     title?: string,
 *     render(ctx): Node,        // required — returns the view element
 *     onMount?(node, ctx): void,
 *     onUnmount?(node): void,
 *   }
 */

import { afterAnimations, clear, el, prefersReducedMotion } from './dom.js';
import { APP } from '../config/app.config.js';

const parseHash = (hash) => {
  const raw = String(hash || '').replace(/^#\/?/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  const path = decodeURIComponent(pathPart.replace(/\/+$/, '').trim());
  return { path, query: new URLSearchParams(queryPart) };
};

export function createRouter({ outlet, routes, defaultRoute, announcer, onChange }) {
  const cache = new Map(); // path -> resolved module
  let current = null; // { route, module, node }
  let navigationToken = 0;

  const findRoute = (path) => routes.find((r) => r.path === path) || null;

  async function loadModule(route) {
    if (cache.has(route.path)) return cache.get(route.path);
    const mod = await route.view();
    const view = mod.default || mod;
    cache.set(route.path, view);
    return view;
  }

  function renderError(route, error) {
    console.error(`[router] failed to load "${route?.path}"`, error);
    return el('section.view', { role: 'region' }, [
      el('div.page-head', {}, [
        el('div.page-head__text', {}, [
          el('h1.page-head__title', { text: 'Something went wrong' }),
          el('p.page-head__desc', {
            text: 'This view could not be loaded. Check the browser console for details.',
          }),
        ]),
      ]),
      el('div.card', {}, [
        el('p.t-sm', { text: String(error && error.message ? error.message : error) }),
      ]),
    ]);
  }

  function renderNotFound(path) {
    return el('section.view', {}, [
      el('div.page-head', {}, [
        el('div.page-head__text', {}, [
          el('h1.page-head__title', { text: 'Page not found' }),
          el('p.page-head__desc', {
            text: `No route matches “${path}”.`,
          }),
        ]),
      ]),
      el('div.card', {}, [
        el(
          'a.btn.btn--primary',
          { href: `#/${defaultRoute}`, style: { alignSelf: 'flex-start' } },
          'Back to dashboard'
        ),
      ]),
    ]);
  }

  async function commit(node, route, ctx) {
    // Animate the outgoing view out, then swap.
    const previous = current;
    if (previous?.node?.isConnected && !prefersReducedMotion()) {
      previous.node.classList.add('is-leaving');
      await afterAnimations(previous.node, 180);
    }
    if (previous?.module?.onUnmount) {
      try {
        previous.module.onUnmount(previous.node);
      } catch (error) {
        console.warn('[router] onUnmount failed', error);
      }
    }

    clear(outlet);
    outlet.appendChild(node);
    outlet.scrollTop = 0;
    window.scrollTo({ top: 0, behavior: 'auto' });

    document.title = route ? `${route.title} · ${APP.name}` : APP.name;

    // Move focus to the view heading for keyboard + screen-reader users.
    const heading = node.querySelector('h1');
    if (heading) {
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    }
    if (announcer) announcer.textContent = route ? `${route.title} view loaded` : 'Page not found';

    if (onChange) onChange(route, ctx);
  }

  async function resolve() {
    const token = ++navigationToken;

    /* In-page anchors are not routes.
       The skip link points at `#main`, and a hash router that treats every
       fragment as a path answered it with "Page not found" — the accessibility
       affordance destroyed the page it was meant to help you reach.
       A route hash is empty or starts with "#/"; anything else is an anchor:
       leave the current view alone and let the browser do its native thing.
       (Phase 5 M8 fix.) */
    const rawHash = String(window.location.hash || '');
    if (rawHash && !rawHash.startsWith('#/')) {
      if (current) return;
      window.location.replace(`#/${defaultRoute}`); // anchor on a cold load
      return;
    }

    const { path, query } = parseHash(window.location.hash);

    if (!path) {
      window.location.replace(`#/${defaultRoute}`);
      return;
    }

    const route = findRoute(path);
    const ctx = { path, query, route, navigate };

    if (!route) {
      await commit(renderNotFound(path), null, ctx);
      return;
    }

    try {
      const module = await loadModule(route);
      if (token !== navigationToken) return; // superseded by a newer navigation

      const node = module.render(ctx);
      node.classList.add('view');
      node.setAttribute('data-route', route.path);
      await commit(node, route, ctx);
      current = { route, module, node };
      module.onMount?.(node, ctx);
    } catch (error) {
      if (token !== navigationToken) return;
      await commit(renderError(route, error), route, ctx);
      current = null;
    }
  }

  function navigate(path, { replace = false } = {}) {
    const target = `#/${String(path).replace(/^#?\/?/, '')}`;
    if (window.location.hash === target) return resolve();
    if (replace) window.location.replace(target);
    else window.location.hash = target;
    return undefined;
  }

  function start() {
    window.addEventListener('hashchange', resolve);
    if (!window.location.hash) window.location.replace(`#/${defaultRoute}`);
    else resolve();
  }

  return { start, navigate, resolve, currentPath: () => parseHash(window.location.hash).path };
}
