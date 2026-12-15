/**
 * Remembers the list view (Collection filter, search, page; My Library page…)
 * last looked at, so Back / Cancel on a design page return to it. Browser only.
 */
const KEY = "wilton:lastCollectionUrl";

export function rememberCollectionUrl() {
  try {
    sessionStorage.setItem(KEY, window.location.pathname + window.location.search);
  } catch {
    // Storage can be unavailable (private mode); Back then goes to the list's first page.
  }
}

function remembered(accept: (url: string) => boolean, fallback: string) {
  try {
    const url = sessionStorage.getItem(KEY);
    if (url && accept(url)) return url;
  } catch {
    // ignore
  }
  return fallback;
}

/** Admin Collection. */
export function collectionReturnUrl() {
  return remembered((u) => u.startsWith("/collection"), "/collection");
}

/** Where Back goes from a design page, based on which design page it is. */
export function backUrlFor(pathname: string) {
  if (pathname.startsWith("/collection")) return collectionReturnUrl();
  if (pathname.startsWith("/my-library")) return remembered((u) => u.startsWith("/my-library"), "/my-library");
  const userLibrary = pathname.match(/^\/accounts\/[^/]+\/library/);
  if (userLibrary) return remembered((u) => u.startsWith(userLibrary[0]), userLibrary[0]);
  // Customer Collection (the home page).
  return remembered((u) => u === "/" || u.startsWith("/?"), "/");
}
