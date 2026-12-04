__d(function(g, r, i, _a, _m, _e, d) {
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
      return b
    }
  });
  var t = r(d[0]),
    s = e(r(d[1])),
    l = e(r(d[2])),
    a = e(r(d[3])),
    n = e(r(d[4])),
    o = e(r(d[5])),
    c = r(d[6]),
    u = r(d[7]),
    f = r(d[8]),
    h = r(d[9]),
    x = r(d[10]),
    j = r(d[11]),
    p = r(d[12]),
    y = r(d[13]),
    m = r(d[14]);

  function b() {
    const e = (0, f.useRouter)(),
      {
        user: a,
        logout: b,
        refresh: S
      } = (0, j.useAuth)(),
      [R, C] = (0, t.useState)(null),
      [P, z] = (0, t.useState)(0),
      [k, T] = (0, t.useState)('\u2014'),
      [I, W] = (0, t.useState)(0),
      [A, D] = (0, t.useState)(0),
      [E, M] = (0, t.useState)(!1),
      V = (0, t.useCallback)(async () => {
        const [e, t, s, l, a] = await Promise.all([(0, p.api)('/volunteers/me').catch(() => null), (0, p.api)('/training/my').catch(() => ({
          items: []
        })), (0, p.api)('/quiz/attempts/mine').catch(() => ({
          items: []
        })), (0, p.api)('/devices').catch(() => ({
          mine: [],
          shared: []
        })), (0, p.api)('/contacts').catch(() => ({
          items: []
        }))]);
        C(e), z(t.items?.length || 0);
        const n = (s.items || []).reduce((e, t) => !e || t.score / t.total > e.score / e.total ? t : e, null);
        T(n ? `${Math.round(n.score/n.total*100)}` : '\u2014'), W(l.mine?.length || 0), D(a.items?.length || 0), S()
      }, [S]);
    (0, f.useFocusEffect)((0, t.useCallback)(() => {
      V()
    }, [V]));
    const _ = a?.isAdmin ? '\u5e73\u53f0\u7ba1\u7406\u5458' : R ? R.pending ? '\u6551\u62a4\u5458\uff08\u5f85\u5ba1\u6838\uff09' : '\u793e\u533a\u6551\u62a4\u5458' : '\u793e\u533a\u5c45\u6c11';
    return (0, m.jsxs)(h.Screen, {
      edges: ['top'],
      refreshControl: (0, m.jsx)(l.default, {
        refreshing: E,
        onRefresh: async () => {
          M(!0), await V(), M(!1)
        },
        tintColor: "#fff"
      }),
      children: [(0, m.jsxs)(c.LinearGradient, {
        colors: ['#C8102E', '#960A22'],
        start: {
          x: 0,
          y: 0
        },
        end: {
          x: 1,
          y: 1
        },
        style: w.header,
        children: [(0, m.jsx)(o.default, {
          style: w.orb
        }), (0, m.jsxs)(o.default, {
          style: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 13
          },
          children: [(0, m.jsx)(o.default, {
            style: w.avatarWrap,
            children: (0, m.jsx)(o.default, {
              style: w.avatar,
              children: (0, m.jsx)(n.default, {
                style: {
                  color: y.colors.primary,
                  fontSize: 24,
                  fontWeight: '900'
                },
                children: (a?.name || '\xb7').slice(0, 1)
              })
            })
          }), (0, m.jsxs)(o.default, {
            style: {
              flex: 1
            },
            children: [(0, m.jsx)(n.default, {
              style: {
                color: '#fff',
                fontSize: 22,
                fontWeight: '900'
              },
              children: a?.name || '\u5c45\u6c11'
            }), (0, m.jsx)(n.default, {
              style: {
                color: 'rgba(255,255,255,0.76)',
                fontSize: 11.5,
                marginTop: 5
              },
              children: a?.phone || ''
            }), (0, m.jsxs)(o.default, {
              style: w.roleBadge,
              children: [(0, m.jsx)(u.Ionicons, {
                name: a?.isAdmin ? 'shield-checkmark' : R ? 'medkit' : 'person',
                size: 11,
                color: "#fff"
              }), (0, m.jsx)(n.default, {
                style: {
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: '800'
                },
                children: _
              })]
            })]
          }), (0, m.jsx)(x.BrandMark, {
            size: 54,
            ring: !0
          })]
        }), (0, m.jsxs)(o.default, {
          style: w.stats,
          children: [(0, m.jsx)(v, {
            value: P,
            label: "\u6211\u7684\u57f9\u8bad"
          }), (0, m.jsx)(o.default, {
            style: w.statDivider
          }), (0, m.jsx)(v, {
            value: R?.hours ?? 0,
            label: "\u670d\u52a1\u65f6\u957f",
            suffix: "h"
          }), (0, m.jsx)(o.default, {
            style: w.statDivider
          }), (0, m.jsx)(v, {
            value: k,
            label: "\u8003\u6838\u6700\u4f73",
            suffix: '\u2014' === k ? '' : '\u5206'
          })]
        })]
      }), (0, m.jsxs)(o.default, {
        style: {
          marginTop: 16
        },
        children: [(0, m.jsxs)(h.Card, {
          style: {
            paddingVertical: 4
          },
          children: [(0, m.jsx)(h.Row, {
            icon: "heart",
            title: "\u5065\u5eb7\u6863\u6848",
            desc: "\u8840\u578b\u3001\u8fc7\u654f\u53f2\u4e0e\u7528\u836f\u4fe1\u606f\uff0c\u6551\u63f4\u65f6\u53ef\u6388\u6743\u67e5\u770b",
            onPress: () => e.push('/health')
          }), (0, m.jsx)(o.default, {
            style: w.divider
          }), (0, m.jsx)(h.Row, {
            icon: "call",
            title: "\u7d27\u6025\u8054\u7cfb\u4eba",
            desc: A ? `\u5df2\u6dfb\u52a0 ${A} \u4f4d\u8054\u7cfb\u4eba` : '\u547c\u6551\u65f6\u540c\u6b65\u901a\u77e5\u5bb6\u4eba',
            onPress: () => e.push('/contacts')
          }), (0, m.jsx)(o.default, {
            style: w.divider
          }), (0, m.jsx)(h.Row, {
            icon: "watch",
            title: "\u667a\u80fd\u8bbe\u5907",
            desc: I ? `\u5df2\u7ed1\u5b9a ${I} \u53f0\u8bbe\u5907` : '\u7ed1\u5b9a\u624b\u73af\u3001AED \u7269\u8054\u7f51\u8bbe\u5907',
            onPress: () => e.push('/devices')
          })]
        }), (0, m.jsxs)(h.Card, {
          style: {
            paddingVertical: 4,
            marginTop: 12
          },
          children: [(0, m.jsx)(h.Row, {
            icon: "notifications",
            title: "\u6d88\u606f\u901a\u77e5",
            desc: "\u547c\u6551\u3001\u8c03\u5ea6\u4e0e\u7cfb\u7edf\u6d88\u606f",
            onPress: () => e.push('/notifications')
          }), (0, m.jsx)(o.default, {
            style: w.divider
          }), (0, m.jsx)(h.Row, {
            icon: "school",
            title: "\u6211\u7684\u57f9\u8bad",
            desc: "\u62a5\u540d\u8bb0\u5f55\u4e0e\u5b66\u4e60\u8fdb\u5ea6",
            onPress: () => e.push('/training')
          }), (0, m.jsx)(o.default, {
            style: w.divider
          }), (0, m.jsx)(h.Row, {
            icon: "clipboard",
            title: "\u8003\u6838\u8bb0\u5f55",
            desc: "\u6025\u6551\u77e5\u8bc6\u8003\u6838\u4e0e\u6210\u7ee9",
            onPress: () => e.push('/quiz')
          })]
        }), (0, m.jsx)(n.default, {
          style: w.section,
          children: "\u5b88\u62a4\u8005\u670d\u52a1"
        }), (0, m.jsxs)(h.Card, {
          style: {
            paddingVertical: 4
          },
          children: [(0, m.jsx)(h.Row, {
            icon: "shield",
            title: R ? '\u6551\u62a4\u5458\u5de5\u4f5c\u53f0' : '\u7533\u8bf7\u6210\u4e3a\u6551\u62a4\u5458',
            desc: R ? `${R.level||'\u6551\u62a4\u5458'} \xb7 ${R.duty?'\u503c\u5b88\u4e2d':'\u672a\u503c\u5b88'}` : '\u6301\u8bc1\u6551\u62a4\u5458\u53ef\u63a5\u6536\u9644\u8fd1\u547c\u6551\u4efb\u52a1',
            onPress: () => e.push('/volunteer')
          }), (0, m.jsx)(o.default, {
            style: w.divider
          }), (0, m.jsx)(h.Row, {
            icon: "ribbon",
            title: "\u6551\u62a4\u5458\u8d44\u8d28\u8ba4\u8bc1",
            desc: "\u63d0\u4ea4\u8bc1\u4e66\uff0c\u5ba1\u6838\u901a\u8fc7\u540e\u53c2\u4e0e\u6551\u63f4",
            onPress: () => e.push('/rescuer')
          })]
        }), (0, m.jsx)(n.default, {
          style: w.section,
          children: "\u66f4\u591a"
        }), (0, m.jsxs)(h.Card, {
          style: {
            paddingVertical: 4
          },
          children: [(0, m.jsx)(h.Row, {
            icon: "document-text",
            title: "\u7528\u6237\u534f\u8bae\u4e0e\u9690\u79c1\u653f\u7b56",
            onPress: () => e.push('/legal')
          }), (0, m.jsx)(o.default, {
            style: w.divider
          }), (0, m.jsx)(h.Row, {
            icon: "information-circle",
            title: "\u5173\u4e8e\u667a\u62a4\u65b9\u821f",
            desc: "\u9752\u5fc3\u5b88\u62a4 \xb7 SMART RESCUE",
            onPress: () => s.default.alert('\u667a\u62a4\u65b9\u821f', '\u793e\u533a\u6025\u6551\u4e92\u52a9\u5e73\u53f0\n\u9752\u5fc3\u5b88\u62a4 \xb7 SMART RESCUE\n\n\u5e73\u53f0\u63d0\u4f9b\u547c\u6551\u8c03\u5ea6\u4e0e\u6025\u6551\u4fe1\u606f\u8f85\u52a9\uff0c\u7d27\u6025\u60c5\u51b5\u8bf7\u7b2c\u4e00\u65f6\u95f4\u62e8\u6253 120\u3002')
          })]
        }), (0, m.jsx)(h.Btn, {
          label: "\u9000\u51fa\u767b\u5f55",
          variant: "ghost",
          onPress: () => {
            s.default.alert('\u9000\u51fa\u767b\u5f55', '\u786e\u5b9a\u8981\u9000\u51fa\u5f53\u524d\u8d26\u53f7\u5417\uff1f', [{
              text: '\u53d6\u6d88',
              style: 'cancel'
            }, {
              text: '\u9000\u51fa',
              style: 'destructive',
              onPress: async () => {
                await b(), e.replace('/login')
              }
            }])
          },
          style: {
            marginTop: 18
          }
        }), (0, m.jsx)(o.default, {
          style: {
            alignItems: 'center',
            marginTop: 18
          },
          children: (0, m.jsx)(n.default, {
            style: {
              fontSize: 9.5,
              color: y.colors.faint,
              letterSpacing: 1
            },
            children: "\u667a\u62a4\u65b9\u821f v1.0.0 \xb7 \u9752\u5fc3\u5b88\u62a4"
          })
        })]
      })]
    })
  }

  function v({
    value: e,
    label: t,
    suffix: s
  }) {
    return (0, m.jsxs)(o.default, {
      style: {
        flex: 1,
        alignItems: 'center'
      },
      children: [(0, m.jsxs)(n.default, {
        style: {
          color: '#fff',
          fontSize: 21,
          fontWeight: '900'
        },
        children: [e, (0, m.jsx)(n.default, {
          style: {
            fontSize: 10,
            fontWeight: '600'
          },
          children: s || ''
        })]
      }), (0, m.jsx)(n.default, {
        style: {
          color: 'rgba(255,255,255,0.7)',
          fontSize: 9.5,
          marginTop: 3
        },
        children: t
      })]
    })
  }
  const w = a.default.create({
    header: {
      borderRadius: 24,
      padding: 20,
      marginTop: 8,
      overflow: 'hidden',
      ...y.shadow.float
    },
    orb: {
      position: 'absolute',
      right: -40,
      top: -50,
      width: 160,
      height: 160,
      borderRadius: 80,
      backgroundColor: 'rgba(255,255,255,0.07)'
    },
    avatarWrap: {
      width: 70,
      height: 70,
      borderRadius: 35,
      backgroundColor: 'rgba(255,255,255,0.2)',
      alignItems: 'center',
      justifyContent: 'center'
    },
    avatar: {
      width: 62,
      height: 62,
      borderRadius: 31,
      backgroundColor: '#fff',
      alignItems: 'center',
      justifyContent: 'center'
    },
    roleBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: 'rgba(255,255,255,0.18)',
      alignSelf: 'flex-start',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      marginTop: 8
    },
    stats: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 18,
      backgroundColor: 'rgba(255,255,255,0.12)',
      borderRadius: 15,
      paddingVertical: 11
    },
    statDivider: {
      width: 1,
      height: 24,
      backgroundColor: 'rgba(255,255,255,0.18)'
    },
    divider: {
      height: 1,
      backgroundColor: y.colors.line,
      marginLeft: 62
    },
    section: {
      fontSize: 12.5,
      fontWeight: '800',
      color: y.colors.faint,
      marginTop: 20,
      marginBottom: 8,
      marginLeft: 4,
      letterSpacing: .5
    }
  })
}, 765, [12, 101, 132, 28, 188, 109, 790, 791, 788, 792, 793, 795, 796, 789, 6]);