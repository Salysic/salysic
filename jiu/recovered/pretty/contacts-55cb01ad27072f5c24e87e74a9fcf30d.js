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
    l = e(r(_d[2])),
    o = e(r(_d[3])),
    s = e(r(_d[4])),
    c = e(r(_d[5])),
    d = e(r(_d[6])),
    h = r(_d[7]),
    u = r(_d[8]),
    p = r(_d[9]),
    f = r(_d[10]),
    x = r(_d[11]),
    y = r(_d[12]);

  function j() {
    const [e, s] = (0, t.useState)([]), [j, T] = (0, t.useState)(!0), [C, S] = (0, t.useState)({
      id: '',
      name: '',
      phone: '',
      relation: ''
    }), [w, P] = (0, t.useState)(!1), v = (0, t.useCallback)(async () => {
      const e = await (0, f.api)('/contacts').catch(() => ({
        items: []
      }));
      s(e.items || []), T(!1)
    }, []);
    (0, u.useFocusEffect)((0, t.useCallback)(() => {
      v()
    }, [v]));
    const B = e => {
      n.default.alert('\u5220\u9664\u8054\u7cfb\u4eba', `\u786e\u5b9a\u5220\u9664 ${e.name}\uff1f`, [{
        text: '\u53d6\u6d88',
        style: 'cancel'
      }, {
        text: '\u5220\u9664',
        style: 'destructive',
        onPress: async () => {
          await (0, f.api)(`/contacts/${e.id}`, {
            method: 'DELETE'
          }).catch(() => {}), await v()
        }
      }])
    };
    return (0, y.jsxs)(p.Screen, {
      children: [(0, y.jsx)(p.TopBar, {
        title: "\u7d27\u6025\u8054\u7cfb\u4eba",
        subtitle: "\u547c\u6551\u65f6\u540c\u6b65\u901a\u77e5\u5e76\u652f\u6301\u4e00\u952e\u62e8\u53f7"
      }), j ? (0, y.jsx)(p.Loading, {}) : (0, y.jsxs)(y.Fragment, {
        children: [0 === e.length ? (0, y.jsx)(p.Empty, {
          icon: "people-outline",
          title: "\u8fd8\u6ca1\u6709\u7d27\u6025\u8054\u7cfb\u4eba",
          desc: "\u6dfb\u52a0\u5bb6\u4eba\u6216\u670b\u53cb\uff0c\u7d27\u6025\u547c\u6551\u65f6\u53ef\u5feb\u901f\u8054\u7cfb"
        }) : e.map(e => (0, y.jsx)(p.Card, {
          style: {
            marginBottom: 9
          },
          children: (0, y.jsxs)(d.default, {
            style: {
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12
            },
            children: [(0, y.jsx)(d.default, {
              style: b.avatar,
              children: (0, y.jsx)(c.default, {
                style: {
                  color: x.colors.primary,
                  fontWeight: '900',
                  fontSize: 16
                },
                children: e.name.slice(0, 1)
              })
            }), (0, y.jsxs)(d.default, {
              style: {
                flex: 1
              },
              children: [(0, y.jsx)(p.AppText, {
                style: {
                  fontSize: 14.5,
                  fontWeight: '900'
                },
                children: e.name
              }), (0, y.jsxs)(p.AppText, {
                style: {
                  fontSize: 11,
                  color: x.colors.faint,
                  marginTop: 3
                },
                children: [e.relation || '\u8054\u7cfb\u4eba', " \xb7 ", e.phone]
              })]
            }), (0, y.jsx)(o.default, {
              onPress: () => l.default.openURL(`tel:${e.phone}`).catch(() => {}),
              style: b.iconBtn,
              children: (0, y.jsx)(h.Ionicons, {
                name: "call",
                size: 17,
                color: x.colors.teal
              })
            }), (0, y.jsx)(o.default, {
              onPress: () => S({
                id: e.id,
                name: e.name,
                phone: e.phone,
                relation: e.relation || ''
              }),
              style: b.iconBtn,
              children: (0, y.jsx)(h.Ionicons, {
                name: "create-outline",
                size: 17,
                color: x.colors.sub
              })
            }), (0, y.jsx)(o.default, {
              onPress: () => B(e),
              style: b.iconBtn,
              children: (0, y.jsx)(h.Ionicons, {
                name: "trash-outline",
                size: 17,
                color: x.colors.primary
              })
            })]
          })
        }, e.id)), (0, y.jsxs)(p.Card, {
          style: {
            marginTop: 14
          },
          children: [(0, y.jsx)(c.default, {
            style: {
              fontSize: 14.5,
              fontWeight: '900',
              marginBottom: 12
            },
            children: C.id ? '\u7f16\u8f91\u8054\u7cfb\u4eba' : '\u6dfb\u52a0\u8054\u7cfb\u4eba'
          }), (0, y.jsx)(p.Field, {
            label: "\u59d3\u540d",
            placeholder: "\u8054\u7cfb\u4eba\u59d3\u540d",
            value: C.name,
            onChangeText: e => S({
              ...C,
              name: e
            })
          }), (0, y.jsx)(p.Field, {
            label: "\u624b\u673a\u53f7",
            placeholder: "\u7528\u4e8e\u7d27\u6025\u8054\u7cfb",
            keyboardType: "phone-pad",
            value: C.phone,
            onChangeText: e => S({
              ...C,
              phone: e
            })
          }), (0, y.jsx)(p.Field, {
            label: "\u5173\u7cfb",
            placeholder: "\u5982\uff1a\u7236\u4eb2\u3001\u914d\u5076\u3001\u90bb\u5c45",
            value: C.relation,
            onChangeText: e => S({
              ...C,
              relation: e
            })
          }), (0, y.jsxs)(d.default, {
            style: {
              flexDirection: 'row',
              gap: 9
            },
            children: [!!C.id && (0, y.jsx)(p.Btn, {
              label: "\u53d6\u6d88",
              variant: "ghost",
              onPress: () => S({
                id: '',
                name: '',
                phone: '',
                relation: ''
              }),
              style: {
                flex: 1
              }
            }), (0, y.jsx)(p.Btn, {
              label: C.id ? '\u4fdd\u5b58\u4fee\u6539' : '\u6dfb\u52a0\u8054\u7cfb\u4eba',
              onPress: async () => {
                if (C.name.trim() && C.phone.trim()) {
                  P(!0);
                  try {
                    C.id ? await (0, f.api)(`/contacts/${C.id}`, {
                      method: 'PUT',
                      body: {
                        name: C.name,
                        phone: C.phone,
                        relation: C.relation
                      }
                    }) : await (0, f.api)('/contacts', {
                      method: 'POST',
                      body: {
                        name: C.name,
                        phone: C.phone,
                        relation: C.relation
                      }
                    }), S({
                      id: '',
                      name: '',
                      phone: '',
                      relation: ''
                    }), await v()
                  } catch (e) {
                    n.default.alert('\u4fdd\u5b58\u5931\u8d25', e?.message || '')
                  } finally {
                    P(!1)
                  }
                } else n.default.alert('\u8bf7\u586b\u5199\u5b8c\u6574', '\u9700\u8981\u59d3\u540d\u4e0e\u7535\u8bdd')
              },
              loading: w,
              style: {
                flex: 2
              }
            })]
          })]
        })]
      })]
    })
  }
  const b = s.default.create({
    avatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: x.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center'
    },
    iconBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: '#F6F7F9',
      alignItems: 'center',
      justifyContent: 'center'
    }
  })
}, 771, [12, 101, 221, 245, 28, 188, 109, 791, 788, 792, 796, 789, 6]);