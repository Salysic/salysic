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
      return y
    }
  });
  var t = r(d[0]),
    n = e(r(d[1])),
    l = e(r(d[2])),
    s = e(r(d[3])),
    o = r(d[4]),
    c = r(d[5]),
    u = r(d[6]),
    f = r(d[7]),
    h = r(d[8]);

  function y() {
    const [e, y] = (0, t.useState)(null), [j, p] = (0, t.useState)(null), [x, b] = (0, t.useState)(!0), [S, v] = (0, t.useState)(!1);
    (0, t.useEffect)(() => {
      Promise.all([(0, c.api)('/legal/current').catch(() => null), (0, c.api)('/consent').catch(() => null)]).then(([e, t]) => {
        y(e), p(t)
      }).finally(() => b(!1))
    }, []);
    return (0, h.jsxs)(o.Screen, {
      children: [(0, h.jsx)(o.TopBar, {
        title: "\u7528\u6237\u534f\u8bae\u4e0e\u9690\u79c1\u653f\u7b56",
        subtitle: e ? `\u7248\u672c ${e.version} \xb7 ${(0,u.dateOnly)(e.published_at)}` : ''
      }), x ? (0, h.jsx)(o.Loading, {}) : (0, h.jsxs)(h.Fragment, {
        children: [(0, h.jsx)(o.Card, {
          children: (0, h.jsx)(o.AppText, {
            style: {
              fontSize: 13.5,
              lineHeight: 24,
              color: f.colors.ink
            },
            children: e?.body || '\u6682\u65e0\u534f\u8bae\u5185\u5bb9'
          })
        }), j && !j.agreed && (0, h.jsx)(o.Btn, {
          label: S ? '\u63d0\u4ea4\u4e2d\u2026' : '\u6211\u5df2\u9605\u8bfb\u5e76\u540c\u610f',
          onPress: async () => {
            v(!0);
            try {
              await (0, c.api)('/consent', {
                method: 'POST',
                body: {
                  version: e?.version || '1.0',
                  agreed: !0
                }
              }), p({
                agreed: !0,
                version: e?.version
              }), n.default.alert('\u5df2\u540c\u610f', '\u611f\u8c22\u60a8\u9605\u8bfb\u5e76\u540c\u610f\u5e73\u53f0\u534f\u8bae\u3002')
            } catch (e) {
              n.default.alert('\u64cd\u4f5c\u5931\u8d25', e?.message || '')
            } finally {
              v(!1)
            }
          },
          loading: S,
          style: {
            marginTop: 16
          }
        }), j?.agreed && (0, h.jsx)(l.default, {
          style: {
            alignItems: 'center',
            marginTop: 16
          },
          children: (0, h.jsx)(s.default, {
            style: {
              color: f.colors.green,
              fontSize: 12,
              fontWeight: '800'
            },
            children: "\u5df2\u540c\u610f\u5f53\u524d\u7248\u672c\u534f\u8bae"
          })
        })]
      })]
    })
  }
}, 776, [12, 101, 109, 188, 792, 796, 798, 789, 6]);