__d(function(g, r, i, a, m, _e, _d) {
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
      return j
    }
  });
  var t = r(_d[0]),
    n = e(r(_d[1])),
    o = e(r(_d[2])),
    s = e(r(_d[3])),
    l = e(r(_d[4])),
    c = r(_d[5]),
    d = r(_d[6]),
    u = r(_d[7]),
    f = r(_d[8]),
    x = r(_d[9]),
    h = r(_d[10]);

  function j() {
    const e = (0, d.useRouter)(),
      [o, j] = (0, t.useState)([]),
      [y, b] = (0, t.useState)(!0);
    return (0, t.useEffect)(() => {
      (0, f.api)('/assistant/simulations').then(e => j(e.items || [])).finally(() => b(!1))
    }, []), (0, h.jsxs)(u.Screen, {
      children: [(0, h.jsx)(u.TopBar, {
        title: "\u60c5\u666f\u6f14\u7ec3",
        subtitle: "\u5728\u771f\u5b9e\u573a\u666f\u4e2d\u7ec3\u4e60\u6025\u6551\u51b3\u7b56"
      }), (0, h.jsxs)(l.default, {
        style: p.tip,
        children: [(0, h.jsx)(c.Ionicons, {
          name: "bulb",
          size: 17,
          color: x.colors.teal
        }), (0, h.jsx)(s.default, {
          style: {
            flex: 1,
            fontSize: 11.5,
            color: x.colors.sub,
            lineHeight: 18
          },
          children: "\u6bcf\u4e2a\u6f14\u7ec3\u5305\u542b\u591a\u4e2a\u5173\u952e\u51b3\u7b56\u70b9\uff0c\u7cfb\u7edf\u4f1a\u5373\u65f6\u53cd\u9988\u5e76\u7ed9\u51fa\u7efc\u5408\u8bc4\u5206\u3002"
        })]
      }), y ? (0, h.jsx)(u.Loading, {}) : o.map(t => (0, h.jsx)(n.default, {
        onPress: () => e.push(`/simulation/${t.id}`),
        style: {
          marginBottom: 10
        },
        children: (0, h.jsxs)(u.Card, {
          style: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12
          },
          children: [(0, h.jsx)(l.default, {
            style: p.icon,
            children: (0, h.jsx)(s.default, {
              style: {
                fontSize: 27
              },
              children: t.icon
            })
          }), (0, h.jsxs)(l.default, {
            style: {
              flex: 1
            },
            children: [(0, h.jsxs)(l.default, {
              style: {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 7
              },
              children: [(0, h.jsx)(u.AppText, {
                style: {
                  fontSize: 15,
                  fontWeight: '900',
                  flex: 1
                },
                children: t.title
              }), (0, h.jsx)(u.Badge, {
                text: t.difficulty,
                tone: '\u8fdb\u9636' === t.difficulty ? 'amber' : 'teal'
              })]
            }), (0, h.jsx)(u.AppText, {
              style: {
                fontSize: 11.5,
                color: x.colors.sub,
                lineHeight: 18,
                marginTop: 5
              },
              numberOfLines: 2,
              children: t.summary
            }), (0, h.jsxs)(u.AppText, {
              style: {
                fontSize: 10,
                color: x.colors.faint,
                marginTop: 6
              },
              children: ["\u7ea6 ", t.minutes, " \u5206\u949f"]
            })]
          }), (0, h.jsx)(c.Ionicons, {
            name: "chevron-forward",
            size: 17,
            color: x.colors.faint
          })]
        })
      }, t.id))]
    })
  }
  const p = o.default.create({
    tip: {
      flexDirection: 'row',
      gap: 8,
      backgroundColor: x.colors.tealSoft,
      borderRadius: 12,
      padding: 11,
      marginBottom: 14
    },
    icon: {
      width: 54,
      height: 54,
      borderRadius: 16,
      backgroundColor: '#F7F8F9',
      alignItems: 'center',
      justifyContent: 'center'
    }
  })
}, 783, [12, 245, 28, 188, 109, 791, 788, 792, 796, 789, 6]);