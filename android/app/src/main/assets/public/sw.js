/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "2f6cce3a9f057f16169e64be4242379b"
  }, {
    "url": "pwa-512x512.png",
    "revision": "d3113142fc24f414244183ffc30991d5"
  }, {
    "url": "pwa-192x192.png",
    "revision": "271f41b8f4328f248efe577177e2e36b"
  }, {
    "url": "index.html",
    "revision": "9556138e3291b94033d3190fb4f4fbb9"
  }, {
    "url": "icon.svg",
    "revision": "1d2e760828ea7382d163d8dd4adbca1d"
  }, {
    "url": "favicon.ico",
    "revision": "9a5ce969fbbc2aca7f55fe173da1c04e"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "26ffe762389a82326ee58c6d475c51ad"
  }, {
    "url": "assets/web-CW_Ece1W.js",
    "revision": null
  }, {
    "url": "assets/index-xQegzIER.css",
    "revision": null
  }, {
    "url": "assets/index-4re18j6X.js",
    "revision": null
  }, {
    "url": "assets/dishub-banten-logo.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_fe9efcaf.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f36bc005.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_de3caee2.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_cb85cb18.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ac9123f8.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_9a2a9a27.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6af7cbbe.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2f0dc8e5.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2dca4392.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_133ff642.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_0c4effbe.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_05d7e3ce.png",
    "revision": null
  }, {
    "url": "assets/aistudio/WhatsApp_Image_2026-09-23_at_13.16.45_203d906e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/PoskoLalin___Mockup_Beranda___Absen_17411a43.html",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "26ffe762389a82326ee58c6d475c51ad"
  }, {
    "url": "favicon.ico",
    "revision": "9a5ce969fbbc2aca7f55fe173da1c04e"
  }, {
    "url": "icon.svg",
    "revision": "1d2e760828ea7382d163d8dd4adbca1d"
  }, {
    "url": "pwa-192x192.png",
    "revision": "271f41b8f4328f248efe577177e2e36b"
  }, {
    "url": "pwa-512x512.png",
    "revision": "d3113142fc24f414244183ffc30991d5"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "2f6cce3a9f057f16169e64be4242379b"
  }, {
    "url": "assets/dishub-banten-logo.png",
    "revision": "59be73348b77457442ac1d3ba571eec4"
  }, {
    "url": "manifest.webmanifest",
    "revision": "d5a567d0d18c11bb9c6348e3cdc60577"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/__/, /^\/api/]
  }));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
