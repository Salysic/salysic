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
      return x
    }
  });
  var t = r(_d[0]),
    o = e(r(_d[1])),
    n = e(r(_d[2])),
    l = e(r(_d[3])),
    c = e(r(_d[4])),
    s = r(_d[5]),
    d = r(_d[6]),
    u = r(_d[7]),
    f = r(_d[8]),
    h = r(_d[9]),
    y = r(_d[10]),
    p = r(_d[11]);

  function x() {
    const e = (0, d.useRouter)(),
      [n, x] = (0, t.useState)([]),
      [b, S] = (0, t.useState)(0),
      [v, w] = (0, t.useState)(!0),
      T = (0, t.useCallback)(async () => {
        const e = await (0, f.api)('/notifications').catch(() => ({
          items: [],
          unread: 0
        }));
        x(e.items || []), S(e.unread || 0), w(!1)
      }, []);
    (0, d.useFocusEffect)((0, t.useCallback)(() => {
      T()
    }, [T]));
    const C = async t => {
      t.read || (await (0, f.api)(`/notifications/${t.id}/read`, {
        method: 'POST'
      }).catch(() => {}), x(e => e.map(e => e.id === t.id ? {
        ...e,
        read: !0
      } : e)), S(e => Math.max(0, e - 1))), 'incident' === t.entityType && t.entityId && e.push(`/incident/${t.entityId}`)
    };
    return (0, p.jsxs)(u.Screen, {
      children: [(0, p.jsx)(u.TopBar, {
        title: "\u6d88\u606f\u901a\u77e5",
        subtitle: b ? `${b} \u6761\u672a\u8bfb` : '\u5168\u90e8\u5df2\u8bfb',
        right: b > 0 ? (0, p.jsx)(o.default, {
          onPress: async () => {
            await (0, f.api)('/notifications/read-all', {
              method: 'POST'
            }).catch(() => {}), x(e => e.map(e => ({
              ...e,
              read: !0
            }))), S(0)
          },
          children: (0, p.jsx)(l.default, {
            style: {
              color: y.colors.primary,
              fontSize: 12,
              fontWeight: '800'
            },
            children: "\u5168\u90e8\u5df2\u8bfb"
          })
        }) : void 0
      }), v ? (0, p.jsx)(u.Loading, {}) : 0 === n.length ? (0, p.jsx)(u.Empty, {
        icon: "notifications-off-outline",
        title: "\u6682\u65e0\u6d88\u606f",
        desc: "\u547c\u6551\u3001\u8c03\u5ea6\u4e0e\u7cfb\u7edf\u901a\u77e5\u4f1a\u663e\u793a\u5728\u8fd9\u91cc"
      }) : n.map(e => (0, p.jsx)(o.default, {
        onPress: () => C(e),
        style: {
          marginBottom: 9
        },
        children: (0, p.jsxs)(u.Card, {
          style: e.read ? {
            padding: 13
          } : {
            borderLeftWidth: 3,
            borderLeftColor: y.colors.primary,
            padding: 13
          },
          children: [(0, p.jsxs)(c.default, {
            style: {
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8
            },
            children: [(0, p.jsx)(c.default, {
              style: [j.icon, {
                backgroundColor: 'critical' === e.level ? y.colors.primarySoft : 'warning' === e.level ? y.colors.amberSoft : y.colors.tealSoft
              }],
              children: (0, p.jsx)(s.Ionicons, {
                name: 'critical' === e.level ? 'alert' : 'warning' === e.level ? 'warning' : 'success' === e.level ? 'checkmark-circle' : 'notifications',
                size: 17,
                color: 'critical' === e.level ? y.colors.primary : 'warning' === e.level ? y.colors.amber : y.colors.teal
              })
            }), (0, p.jsx)(u.AppText, {
              style: {
                flex: 1,
                fontSize: 14,
                fontWeight: e.read ? '700' : '900'
              },
              children: e.title
            }), !e.read && (0, p.jsx)(c.default, {
              style: j.dot
            }), (0, p.jsx)(l.default, {
              style: {
                fontSize: 9.5,
                color: y.colors.faint
              },
              children: (0, h.relTime)(e.createdAt)
            })]
          }), (0, p.jsx)(u.AppText, {
            style: {
              fontSize: 12,
              color: y.colors.sub,
              lineHeight: 19,
              marginTop: 9
            },
            children: e.body
          }), 'incident' === e.entityType && (0, p.jsx)(u.Badge, {
            text: "\u67e5\u770b\u4e8b\u4ef6\u8be6\u60c5",
            tone: "red",
            style: {
              marginTop: 9
            }
          })]
        })
      }, e.id))]
    })
  }
  const j = n.default.create({
    card: {
      padding: 13
    },
    icon: {
      width: 32,
      height: 32,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center'
    },
    dot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: y.colors.primary
    }
  })
}, 778, [12, 245, 28, 188, 109, 791, 788, 792, 796, 798, 789, 6]);