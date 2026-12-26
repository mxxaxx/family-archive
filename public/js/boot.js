/* Starts the page once every other file has registered its views, pages and texts. Not inside a frame of another site, which could trick people into clicking. */
if (window.top === window) FA.boot();
