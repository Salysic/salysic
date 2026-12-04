__d(function(g, r, i, a, m, _e, d) {
  "use strict";

  function e(e) {
    return e && e.__esModule ? e : {
      default: e
    }
  }
  Object.defineProperty(_e, '__esModule', {
    value: !0
  }), Object.defineProperty(_e, "default", {
    enumerable: !0,
    get: function() {
      return l
    }
  }), r(d[0]);
  var t = r(d[1]),
    n = e(r(d[2])),
    u = e(r(d[3])),
    o = r(d[4]),
    f = r(d[5]),
    c = r(d[6]);

  function l() {
    const {
      ready: e,
      token: l
    } = (0, o.useAuth)();
    return e ? l ? (0, c.jsx)(t.Redirect, {
      href: "/(tabs)"
    }) : (0, c.jsx)(t.Redirect, {
      href: "/login"
    }) : (0, c.jsx)(n.default, {
      style: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#fff'
      },
      children: (0, c.jsx)(u.default, {
        color: f.colors.primary
      })
    })
  }
}, 775, [12, 788, 109, 228, 795, 789, 6]);