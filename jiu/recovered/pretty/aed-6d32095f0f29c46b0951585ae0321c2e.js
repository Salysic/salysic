__d(function(g, r, _i, _a, m, _e, d) {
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
    l = e(r(d[1])),
    s = e(r(d[2])),
    o = e(r(d[3])),
    n = e(r(d[4])),
    a = e(r(d[5])),
    i = r(d[6]),
    c = r(d[7]),
    u = r(d[8]),
    f = r(d[9]),
    p = r(d[10]),
    x = r(d[11]),
    h = r(d[12]);

  function y() {
    const [e, o] = (0, t.useState)([]), [y, S] = (0, t.useState)(null), [v, T] = (0, t.useState)(null), [z, k] = (0, t.useState)(null), [w, C] = (0, t.useState)(!0), [A, D] = (0, t.useState)(!1), E = (0, t.useCallback)(async () => {
      const [e, t] = await Promise.all([(0, u.api)('/aeds').catch(() => ({
        items: []
      })), (0, f.getFix)()]);
      o(e.items || []), S(t), C(!1)
    }, []);
    (0, t.useEffect)(() => {
      E()
    }, [E]);
    const I = (0, t.useMemo)(() => {
        const t = y || {
          lat: 38.04276,
          lng: 114.51486
        };
        return e.filter(e => !A || 'available' === e.status).map(e => ({
          ...e,
          distance: (0, f.distanceMeters)(t, e.location)
        })).sort((e, t) => (e.distance ?? 1e12) - (t.distance ?? 1e12))
      }, [e, y, A]),
      P = async e => {
        if (v === e.id) return T(null), void k(null);
        T(e.id), k(null);
        try {
          k(await (0, u.api)(`/aeds/${e.id}`))
        } catch (e) {}
      }, B = async e => {
        l.default.alert('\u4e0a\u62a5\u5de1\u68c0', '\u786e\u8ba4\u8bbe\u5907\u5916\u89c2\u5b8c\u597d\u3001\u7535\u6781\u7247\u5728\u6709\u6548\u671f\u5185\u3001\u7535\u91cf\u6b63\u5e38\uff1f', [{
          text: '\u53d6\u6d88',
          style: 'cancel'
        }, {
          text: '\u786e\u8ba4\u6b63\u5e38',
          onPress: async () => {
            await (0, u.api)(`/aeds/${e.id}/inspections`, {
              method: 'POST',
              body: {
                result: 'normal',
                items: ['\u5916\u89c2\u5b8c\u597d', '\u7535\u6781\u7247\u6709\u6548', '\u7535\u91cf\u6b63\u5e38']
              }
            }).catch(() => {}), await E(), l.default.alert('\u5df2\u63d0\u4ea4', '\u5de1\u68c0\u8bb0\u5f55\u5df2\u4fdd\u5b58\uff0c\u611f\u8c22\u60a8\u7684\u5b88\u62a4\u3002')
          }
        }])
      };
    return (0, h.jsxs)(c.Screen, {
      children: [(0, h.jsx)(c.TopBar, {
        title: "AED \u5730\u56fe",
        subtitle: `${e.length} \u53f0\u8bbe\u5907 \xb7 ${e.filter(e=>'available'===e.status).length} \u53f0\u53ef\u7528`,
        right: (0, h.jsx)(s.default, {
          onPress: () => D(!A),
          style: [b.filter, A && {
            backgroundColor: x.colors.primary
          }],
          children: (0, h.jsx)(n.default, {
            style: {
              fontSize: 11,
              color: A ? '#fff' : x.colors.sub,
              fontWeight: '700'
            },
            children: "\u4ec5\u770b\u53ef\u7528"
          })
        })
      }), (0, h.jsxs)(a.default, {
        style: b.tip,
        children: [(0, h.jsx)(i.Ionicons, {
          name: "medkit",
          size: 16,
          color: x.colors.primary
        }), (0, h.jsx)(n.default, {
          style: {
            flex: 1,
            fontSize: 11,
            color: x.colors.sub,
            lineHeight: 17
          },
          children: "AED \u53ef\u88ab\u975e\u4e13\u4e1a\u4eba\u5458\u4f7f\u7528\uff0c\u5f00\u673a\u540e\u6309\u8bed\u97f3\u63d0\u793a\u64cd\u4f5c\u3002\u53d6\u5230\u8bbe\u5907\u540e\u8bf7\u5c3d\u5feb\u524d\u5f80\u60a3\u8005\u8eab\u8fb9\u3002"
        })]
      }), w ? (0, h.jsx)(c.Loading, {}) : 0 === I.length ? (0, h.jsx)(c.Empty, {
        icon: "medkit-outline",
        title: "\u6682\u65e0 AED \u70b9\u4f4d",
        desc: "\u8f96\u533a\u767b\u8bb0 AED \u540e\u4f1a\u663e\u793a\u5728\u8fd9\u91cc"
      }) : I.map(e => {
        const t = v === e.id;
        return (0, h.jsx)(s.default, {
          onPress: () => P(e),
          style: {
            marginBottom: 9
          },
          children: (0, h.jsxs)(c.Card, {
            children: [(0, h.jsxs)(a.default, {
              style: {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12
              },
              children: [(0, h.jsx)(a.default, {
                style: [b.icon, {
                  backgroundColor: 'available' === e.status ? x.colors.primarySoft : '#F3F4F6'
                }],
                children: (0, h.jsx)(i.Ionicons, {
                  name: "medkit",
                  size: 22,
                  color: 'available' === e.status ? x.colors.primary : x.colors.faint
                })
              }), (0, h.jsxs)(a.default, {
                style: {
                  flex: 1
                },
                children: [(0, h.jsxs)(a.default, {
                  style: {
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6
                  },
                  children: [(0, h.jsx)(c.AppText, {
                    style: {
                      fontSize: 14,
                      fontWeight: '900',
                      flex: 1
                    },
                    children: e.name
                  }), (0, h.jsx)(c.Badge, {
                    text: 'available' === e.status ? '\u53ef\u7528' : 'fault' === e.status ? '\u6545\u969c' : e.status || '\u672a\u77e5',
                    tone: 'available' === e.status ? 'green' : 'amber'
                  })]
                }), (0, h.jsx)(c.AppText, {
                  style: {
                    fontSize: 10.5,
                    color: x.colors.faint,
                    marginTop: 4
                  },
                  children: e.address || e.place
                }), (0, h.jsxs)(c.AppText, {
                  style: {
                    fontSize: 10.5,
                    color: x.colors.sub,
                    marginTop: 3
                  },
                  children: [null != e.distance ? (0, f.distanceText)(e.distance) : '\u8ddd\u79bb\u672a\u77e5', " \xb7 \u7535\u91cf ", e.battery ?? '\u2014', "% \xb7 \u5f00\u653e ", e.hours || '\u2014']
                })]
              }), (0, h.jsx)(i.Ionicons, {
                name: t ? 'chevron-up' : 'chevron-down',
                size: 17,
                color: x.colors.faint
              })]
            }), t && (0, h.jsxs)(a.default, {
              style: {
                marginTop: 13,
                borderTopWidth: 1,
                borderTopColor: x.colors.line,
                paddingTop: 12
              },
              children: [(0, h.jsx)(j, {
                label: "\u7535\u6781\u7247\u6709\u6548\u671f",
                value: e.electrodeExpiry ? (0, p.dateOnly)(e.electrodeExpiry) : '\u2014'
              }), (0, h.jsx)(j, {
                label: "\u7ba1\u7406\u5355\u4f4d",
                value: e.manager || '\u2014'
              }), (0, h.jsx)(j, {
                label: "\u6700\u8fd1\u5de1\u68c0",
                value: e.lastInspectionAt ? (0, p.dateOnly)(e.lastInspectionAt) : '\u6682\u65e0\u8bb0\u5f55'
              }), !!z?.inspections?.length && (0, h.jsxs)(a.default, {
                style: {
                  marginTop: 6
                },
                children: [(0, h.jsx)(n.default, {
                  style: {
                    fontSize: 11,
                    color: x.colors.faint,
                    marginBottom: 5
                  },
                  children: "\u5de1\u68c0\u8bb0\u5f55"
                }), z.inspections.slice(0, 3).map(e => (0, h.jsxs)(n.default, {
                  style: {
                    fontSize: 10.5,
                    color: x.colors.sub,
                    marginBottom: 3
                  },
                  children: ["\xb7 ", (0, p.dateOnly)(e.at), " ", e.volunteer || '', " \xb7 ", 'normal' === e.result ? '\u6b63\u5e38' : e.result]
                }, e.id))]
              }), (0, h.jsx)(c.Btn, {
                small: !0,
                label: "\u4e0a\u62a5\u5de1\u68c0",
                icon: "checkmark-circle-outline",
                onPress: () => B(e),
                style: {
                  marginTop: 11
                }
              })]
            })]
          })
        }, e.id)
      })]
    })
  }

  function j({
    label: e,
    value: t
  }) {
    return (0, h.jsxs)(a.default, {
      style: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 4
      },
      children: [(0, h.jsx)(n.default, {
        style: {
          fontSize: 11.5,
          color: x.colors.faint
        },
        children: e
      }), (0, h.jsx)(n.default, {
        style: {
          fontSize: 11.5,
          color: x.colors.ink,
          fontWeight: '600'
        },
        children: t
      })]
    })
  }
  const b = o.default.create({
    filter: {
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 9,
      backgroundColor: '#fff',
      borderWidth: 1,
      borderColor: x.colors.line
    },
    tip: {
      flexDirection: 'row',
      gap: 7,
      backgroundColor: x.colors.primarySoft,
      borderRadius: 12,
      padding: 11,
      marginBottom: 13
    },
    icon: {
      width: 46,
      height: 46,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center'
    }
  })
}, 768, [12, 101, 245, 28, 188, 109, 791, 792, 796, 797, 798, 789, 6]);