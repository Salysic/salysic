__d(function(g, r, i, a, _m, _e, d) {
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
  var t = r(d[0]),
    n = e(r(d[1])),
    s = e(r(d[2])),
    o = e(r(d[3])),
    l = e(r(d[4])),
    c = r(d[5]),
    u = r(d[6]),
    f = r(d[7]),
    m = r(d[8]),
    x = r(d[9]),
    p = r(d[10]),
    h = r(d[11]);

  function j() {
    const [e, s] = (0, t.useState)('open'), [j, S] = (0, t.useState)([]), [T, w] = (0, t.useState)([]), [I, z] = (0, t.useState)(!0), [C, B] = (0, t.useState)(''), P = (0, t.useCallback)(async () => {
      const [e, t] = await Promise.all([(0, m.api)('/training/sessions').catch(() => ({
        items: []
      })), (0, m.api)('/training/my').catch(() => ({
        items: []
      }))]);
      S(e.items || []), w(t.items || []), z(!1)
    }, []);
    (0, u.useFocusEffect)((0, t.useCallback)(() => {
      P()
    }, [P]));
    const A = async e => {
      B(e.id);
      try {
        e.mine ? await (0, m.api)(`/training/sessions/${e.id}/cancel`, {
          method: 'POST'
        }) : await (0, m.api)(`/training/sessions/${e.id}/enroll`, {
          method: 'POST'
        }), await P()
      } finally {
        B('')
      }
    };
    return (0, h.jsxs)(f.Screen, {
      children: [(0, h.jsx)(f.TopBar, {
        title: "\u57f9\u8bad\u4e0e\u62a5\u540d",
        subtitle: "\u7ebf\u4e0b\u6025\u6551\u57f9\u8bad \xb7 \u6301\u8bc1\u6551\u62a4\u5458\u8bfe\u7a0b"
      }), (0, h.jsx)(l.default, {
        style: b.segment,
        children: [
          ['open', '\u5f00\u653e\u62a5\u540d'],
          ['mine', '\u6211\u7684\u62a5\u540d']
        ].map(([t, l]) => (0, h.jsx)(n.default, {
          onPress: () => s(t),
          style: [b.segItem, e === t && b.segOn],
          children: (0, h.jsxs)(o.default, {
            style: [b.segText, e === t && {
              color: p.colors.primary,
              fontWeight: '800'
            }],
            children: [l, 'mine' === t && T.length ? ` (${T.length})` : '']
          })
        }, t))
      }), I ? (0, h.jsx)(f.Loading, {}) : 'open' === e ? 0 === j.length ? (0, h.jsx)(f.Empty, {
        icon: "school-outline",
        title: "\u6682\u65e0\u5f00\u653e\u57f9\u8bad",
        desc: "\u8f96\u533a\u53d1\u5e03\u57f9\u8bad\u540e\u4f1a\u663e\u793a\u5728\u8fd9\u91cc"
      }) : j.map(e => (0, h.jsxs)(f.Card, {
        style: {
          marginBottom: 10
        },
        children: [(0, h.jsxs)(l.default, {
          style: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7
          },
          children: [(0, h.jsx)(f.Badge, {
            text: e.category || '\u6025\u6551\u57f9\u8bad',
            tone: "teal"
          }), e.mine && (0, h.jsx)(f.Badge, {
            text: "\u5df2\u62a5\u540d",
            tone: "green"
          }), (0, h.jsx)(l.default, {
            style: {
              flex: 1
            }
          }), (0, h.jsxs)(o.default, {
            style: {
              fontSize: 10,
              color: p.colors.faint
            },
            children: ["\u5269\u4f59 ", e.remaining, "/", e.quota]
          })]
        }), (0, h.jsx)(f.AppText, {
          style: {
            fontSize: 15.5,
            fontWeight: '900',
            marginTop: 9
          },
          children: e.title
        }), (0, h.jsx)(f.AppText, {
          style: {
            fontSize: 11.5,
            color: p.colors.sub,
            marginTop: 6
          },
          children: e.description || '\u6025\u6551\u6280\u80fd\u57f9\u8bad'
        }), (0, h.jsxs)(l.default, {
          style: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 10,
            marginTop: 10
          },
          children: [(0, h.jsx)(y, {
            icon: "time",
            text: (0, x.dateTime)(e.startsAt)
          }), (0, h.jsx)(y, {
            icon: "location",
            text: e.location || e.place || '\u2014'
          }), (0, h.jsx)(y, {
            icon: "person",
            text: e.teacher || '\u5f85\u5b9a'
          })]
        }), (0, h.jsx)(f.Btn, {
          small: !0,
          label: e.mine ? '\u53d6\u6d88\u62a5\u540d' : e.remaining <= 0 ? '\u540d\u989d\u5df2\u6ee1' : '\u7acb\u5373\u62a5\u540d',
          variant: e.mine ? 'ghost' : 'primary',
          disabled: !e.mine && e.remaining <= 0,
          loading: C === e.id,
          onPress: () => A(e),
          style: {
            marginTop: 12
          }
        })]
      }, e.id)) : 0 === T.length ? (0, h.jsx)(f.Empty, {
        icon: "school-outline",
        title: "\u8fd8\u6ca1\u6709\u62a5\u540d\u8bb0\u5f55",
        desc: "\u62a5\u540d\u53c2\u52a0\u7ebf\u4e0b\u57f9\u8bad\uff0c\u63d0\u5347\u6025\u6551\u80fd\u529b"
      }) : T.map(e => (0, h.jsxs)(f.Card, {
        style: {
          marginBottom: 9,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 11
        },
        children: [(0, h.jsx)(l.default, {
          style: b.icon,
          children: (0, h.jsx)(c.Ionicons, {
            name: "ribbon",
            size: 19,
            color: p.colors.teal
          })
        }), (0, h.jsxs)(l.default, {
          style: {
            flex: 1
          },
          children: [(0, h.jsx)(f.AppText, {
            style: {
              fontSize: 14,
              fontWeight: '800'
            },
            children: e.title || '\u57f9\u8bad\u8bfe\u7a0b'
          }), (0, h.jsxs)(f.AppText, {
            style: {
              fontSize: 10.5,
              color: p.colors.faint,
              marginTop: 4
            },
            children: [(0, x.dateTime)(e.startsAt), " \xb7 ", e.location || e.place || '']
          })]
        }), (0, h.jsx)(f.Badge, {
          text: 'enrolled' === e.status ? '\u5df2\u62a5\u540d' : e.status,
          tone: 'enrolled' === e.status ? 'green' : 'gray'
        })]
      }, e.enrollmentId || e.id))]
    })
  }

  function y({
    icon: e,
    text: t
  }) {
    return (0, h.jsxs)(l.default, {
      style: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4
      },
      children: [(0, h.jsx)(c.Ionicons, {
        name: e,
        size: 12,
        color: p.colors.faint
      }), (0, h.jsx)(o.default, {
        style: {
          fontSize: 10.5,
          color: p.colors.sub
        },
        children: t
      })]
    })
  }
  const b = s.default.create({
    segment: {
      flexDirection: 'row',
      backgroundColor: '#fff',
      borderRadius: 13,
      padding: 4,
      marginBottom: 13
    },
    segItem: {
      flex: 1,
      height: 35,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 10
    },
    segOn: {
      backgroundColor: p.colors.primarySoft
    },
    segText: {
      fontSize: 12,
      color: p.colors.sub,
      fontWeight: '700'
    },
    icon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: p.colors.tealSoft,
      alignItems: 'center',
      justifyContent: 'center'
    }
  })
}, 785, [12, 245, 28, 188, 109, 791, 788, 792, 796, 798, 789, 6]);