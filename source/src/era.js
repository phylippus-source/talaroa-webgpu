(function (globalThis) {
  'use strict';

  var STORAGE_KEY = 'talaroa_era_v1';

  var ERAS = [
    { id: 'origens', label: 'Origens', year: -1200, desc: 'Primeiros assentamentos costeiros e trilhas da floresta.' },
    { id: 'portos', label: 'Era dos Portos', year: 1680, desc: 'Consolidação dos quatro portos-porta naturais.' },
    { id: 'industrial', label: 'Era Industrial', year: 1920, desc: 'Galpões, cais de pedra e primeiras linhas de carga.' },
    { id: 'atlas', label: 'Era do Atlas', year: 1972, desc: 'Tecnologia de massa 1968–1975 e rede estatal completa.' },
    { id: 'pos_tupa', label: 'Pós-Tupã', year: 2040, desc: 'Reconstrução, energia híbrida e ocupação adaptada ao relevo.' }
  ];

  var currentIdx = 3;
  var listeners = [];
  var siteEras = {};

  var storage = {
    getItem: function (key) {
      try {
        if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
          return globalThis.localStorage.getItem(key);
        }
        return null;
      } catch (e) {
        return null;
      }
    },
    setItem: function (key, value) {
      try {
        if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
          globalThis.localStorage.setItem(key, value);
        }
      } catch (e) {
        // ignore
      }
    },
    removeItem: function (key) {
      try {
        if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
          globalThis.localStorage.removeItem(key);
        }
      } catch (e) {
        // ignore
      }
    }
  };

  var loadStorage = function () {
    var stored = storage.getItem(STORAGE_KEY);
    if (stored !== null) {
      try {
        var data = JSON.parse(stored);
        if (data && typeof data.index === 'number' && data.index >= 0 && data.index < ERAS.length) {
          currentIdx = data.index;
          siteEras = (data.siteEras && typeof data.siteEras === 'object') ? data.siteEras : {};
          return;
        }
      } catch (e) {
        // JSON corrompido
      }
    }
    currentIdx = 3;
    siteEras = {};
  };

  var saveStorage = function () {
    try {
      var data = { index: currentIdx, siteEras: siteEras };
      storage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      // ignore
    }
  };

  var notify = function () {
    for (var i = 0; i < listeners.length; i++) {
      var fn = listeners[i];
      if (typeof fn === 'function') {
        fn(ERAS[currentIdx], currentIdx);
      }
    }
  };

  var list = function () {
    return ERAS.slice();
  };

  var getIndex = function () {
    return currentIdx;
  };

  var getCurrent = function () {
    return ERAS[currentIdx] ? Object.assign({}, ERAS[currentIdx]) : null;
  };

  var setIndex = function (idx) {
    idx = Math.max(0, Math.min(idx, ERAS.length - 1));
    if (idx !== currentIdx) {
      currentIdx = idx;
      saveStorage();
      notify();
    }
    return getCurrent();
  };

  var setEra = function (id) {
    for (var i = 0; i < ERAS.length; i++) {
      if (ERAS[i].id === id) {
        return setIndex(i);
      }
    }
    return null;
  };

  var next = function () {
    return setIndex(currentIdx + 1);
  };

  var prev = function () {
    return setIndex(currentIdx - 1);
  };

  var onChange = function (fn) {
    listeners.push(fn);
    return function unsubscribe() {
      var idx = listeners.indexOf(fn);
      if (idx !== -1) {
        listeners.splice(idx, 1);
      }
    };
  };

  var setStorage = function (custom) {
    storage = custom || storage;
  };

  var load = function () {
    loadStorage();
  };

  var save = function () {
    saveStorage();
  };

  var reset = function () {
    currentIdx = 3;
    siteEras = {};
    saveStorage();
    notify();
  };

  var getSiteEra = function (siteId) {
    if (Object.prototype.hasOwnProperty.call(siteEras, siteId)) {
      var idx = siteEras[siteId];
      return ERAS[idx] ? Object.assign({}, ERAS[idx]) : null;
    }
    return getCurrent();
  };

  var setSiteEra = function (siteId, idx) {
    idx = Math.max(0, Math.min(idx, ERAS.length - 1));
    siteEras[siteId] = idx;
    saveStorage();
    return getSiteEra(siteId);
  };

  var clearSiteEra = function (siteId) {
    delete siteEras[siteId];
    saveStorage();
  };

  var TalaroaEra = {
    list: list,
    getIndex: getIndex,
    getCurrent: getCurrent,
    setIndex: setIndex,
    setEra: setEra,
    next: next,
    prev: prev,
    onChange: onChange,
    setStorage: setStorage,
    load: load,
    save: save,
    reset: reset,
    getSiteEra: getSiteEra,
    setSiteEra: setSiteEra,
    clearSiteEra: clearSiteEra
  };

  load();

  if (typeof globalThis !== 'undefined') {
    globalThis.TalaroaEra = TalaroaEra;
  }

  return TalaroaEra;

})(typeof globalThis !== 'undefined' ? globalThis : window);
