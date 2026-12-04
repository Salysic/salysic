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
    l = e(r(_d[1])),
    s = e(r(_d[2])),
    n = e(r(_d[3])),
    o = e(r(_d[4])),
    c = e(r(_d[5])),
    d = r(_d[6]),
    u = r(_d[7]),
    f = r(_d[8]),
    x = r(_d[9]),
    h = r(_d[10]),
    y = r(_d[11]),
    p = r(_d[12]);

  function j() {
    const [e, n] = (0, t.useState)('mine'), [j, v] = (0, t.useState)([]), [T, w] = (0, t.useState)([]), [k, z] = (0, t.useState)(''), [C, B] = (0, t.useState)(!0), [I, A] = (0, t.useState)(!1), [P, D] = (0, t.useState)(null), [F, $] = (0, t.useState)(''), O = (0, t.useCallback)(async () => {
      const e = await (0, x.api)('/devices').catch(() => ({
        mine: [],
        shared: []
      }));
      v(e.mine || []), w(e.shared || []), B(!1)
    }, []);
    (0, u.useFocusEffect)((0, t.useCallback)(() => {
      O()
    }, [O]));
    const W = async e => {
      if (P?.device?.id !== e.id) {
        D({
          device: e
        });
        try {
          D(await (0, x.api)(`/devices/${e.id}`))
        } catch (e) {}
      } else D(null)
    }, _ = async e => {
      $('test');
      try {
        await (0, x.api)(`/devices/${e.id}/test-alert`, {
          method: 'POST'
        }), await W(e), l.default.alert('\u5df2\u89e6\u53d1\u6d4b\u8bd5\u544a\u8b66', '\u5e73\u53f0\u5df2\u6536\u5230\u8bbe\u5907\u6d4b\u8bd5\u4e8b\u4ef6\u3002')
      } catch (e) {
        l.default.alert('\u64cd\u4f5c\u5931\u8d25', e?.message || '')
      } finally {
        $('')
      }
    }, E = e => {
      l.default.alert('\u89e3\u7ed1\u8bbe\u5907', '\u89e3\u7ed1\u540e\u8bbe\u5907\u5c06\u6062\u590d\u4e3a\u516c\u5171\u8bbe\u5907\uff0c\u786e\u5b9a\u7ee7\u7eed\uff1f', [{
        text: '\u53d6\u6d88',
        style: 'cancel'
      }, {
        text: '\u89e3\u7ed1',
        style: 'destructive',
        onPress: async () => {
          try {
            await (0, x.api)(`/devices/${e.id}/unbind`, {
              method: 'POST'
            }), D(null), await O()
          } catch (e) {
            l.default.alert('\u89e3\u7ed1\u5931\u8d25', e?.message || '')
          }
        }
      }])
    }, R = 'mine' === e ? j : T;
    return (0, p.jsxs)(f.Screen, {
      children: [(0, p.jsx)(f.TopBar, {
        title: "\u667a\u80fd\u8bbe\u5907",
        subtitle: "\u624b\u73af\u3001AED \u7269\u8054\u7f51\u4e0e\u8f66\u8f7d\u7ec8\u7aef"
      }), (0, p.jsxs)(f.Card, {
        style: {
          marginBottom: 14
        },
        children: [(0, p.jsx)(o.default, {
          style: {
            fontSize: 13.5,
            fontWeight: '900',
            marginBottom: 10
          },
          children: "\u7ed1\u5b9a\u65b0\u8bbe\u5907"
        }), (0, p.jsxs)(c.default, {
          style: {
            flexDirection: 'row',
            gap: 9,
            alignItems: 'flex-end'
          },
          children: [(0, p.jsx)(c.default, {
            style: {
              flex: 1
            },
            children: (0, p.jsx)(f.Field, {
              placeholder: "\u8f93\u5165\u8bbe\u5907\u7ed1\u5b9a\u7801\uff086 \u4f4d\uff09",
              value: k,
              onChangeText: z,
              keyboardType: "number-pad",
              style: {
                marginBottom: 0
              }
            })
          }), (0, p.jsx)(f.Btn, {
            label: "\u7ed1\u5b9a",
            onPress: async () => {
              if (k.trim()) {
                A(!0);
                try {
                  await (0, x.api)('/devices/bind', {
                    method: 'POST',
                    body: {
                      code: k.trim()
                    }
                  }), z(''), await O(), l.default.alert('\u7ed1\u5b9a\u6210\u529f', '\u8bbe\u5907\u5df2\u7ed1\u5b9a\u5230\u5f53\u524d\u8d26\u53f7\u3002')
                } catch (e) {
                  l.default.alert('\u7ed1\u5b9a\u5931\u8d25', e?.message || '')
                } finally {
                  A(!1)
                }
              }
            },
            loading: I,
            disabled: !k.trim(),
            style: {
              width: 84
            }
          })]
        }), (0, p.jsx)(f.AppText, {
          style: {
            fontSize: 10,
            color: y.colors.faint,
            marginTop: 8
          },
          children: "\u7ed1\u5b9a\u7801\u7531\u8bbe\u5907\u7ba1\u7406\u5458\u63d0\u4f9b\uff0c\u53ef\u5728\u8bbe\u5907\u80cc\u9762\u6216\u7ba1\u7406\u540e\u53f0\u67e5\u770b\u3002"
        })]
      }), (0, p.jsx)(c.default, {
        style: S.segment,
        children: [
          ['mine', `\u6211\u7684\u8bbe\u5907 ${j.length}`],
          ['shared', `\u516c\u5171\u8bbe\u5907 ${T.length}`]
        ].map(([t, l]) => (0, p.jsx)(s.default, {
          onPress: () => n(t),
          style: [S.segItem, e === t && S.segOn],
          children: (0, p.jsx)(o.default, {
            style: [S.segText, e === t && {
              color: y.colors.primary,
              fontWeight: '800'
            }],
            children: l
          })
        }, t))
      }), C ? (0, p.jsx)(f.Loading, {}) : 0 === R.length ? (0, p.jsx)(f.Empty, {
        icon: "watch-outline",
        title: 'mine' === e ? '\u8fd8\u6ca1\u6709\u7ed1\u5b9a\u8bbe\u5907' : '\u672c\u8f96\u533a\u6682\u65e0\u516c\u5171\u8bbe\u5907',
        desc: 'mine' === e ? '\u7ed1\u5b9a\u667a\u80fd\u624b\u73af\u6216 AED \u76d1\u6d4b\u8bbe\u5907\uff0c\u5065\u5eb7\u5f02\u5e38\u65f6\u53ef\u81ea\u52a8\u547c\u6551' : '\u7ba1\u7406\u5458\u63a5\u5165\u8bbe\u5907\u540e\u4f1a\u663e\u793a\u5728\u8fd9\u91cc'
      }) : R.map(t => {
        const l = P?.device?.id === t.id,
          n = P?.telemetry?.[0];
        return (0, p.jsx)(s.default, {
          onPress: () => W(t),
          style: {
            marginBottom: 9
          },
          children: (0, p.jsxs)(f.Card, {
            children: [(0, p.jsxs)(c.default, {
              style: {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12
              },
              children: [(0, p.jsx)(c.default, {
                style: [S.icon, {
                  backgroundColor: 'online' === t.status ? y.colors.tealSoft : '#F3F4F6'
                }],
                children: (0, p.jsx)(d.Ionicons, {
                  name: 'aed' === t.type ? 'medkit' : 'vehicle' === t.type ? 'car-sport' : 'watch',
                  size: 22,
                  color: 'online' === t.status ? y.colors.teal : y.colors.faint
                })
              }), (0, p.jsxs)(c.default, {
                style: {
                  flex: 1
                },
                children: [(0, p.jsxs)(c.default, {
                  style: {
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6
                  },
                  children: [(0, p.jsx)(f.AppText, {
                    style: {
                      fontSize: 14,
                      fontWeight: '900',
                      flex: 1
                    },
                    children: t.name
                  }), (0, p.jsx)(f.Badge, {
                    text: t.statusLabel || t.status,
                    tone: 'online' === t.status ? 'green' : 'alert' === t.status ? 'red' : 'gray'
                  })]
                }), (0, p.jsxs)(f.AppText, {
                  style: {
                    fontSize: 10.5,
                    color: y.colors.faint,
                    marginTop: 4
                  },
                  children: [t.typeLabel, " \xb7 ", t.place || '\u672a\u5206\u914d', " \xb7 \u7535\u91cf ", t.battery ?? '\u2014', "%"]
                }), (0, p.jsxs)(f.AppText, {
                  style: {
                    fontSize: 10,
                    color: y.colors.faint,
                    marginTop: 3
                  },
                  children: ["\u6700\u8fd1\u5728\u7ebf ", t.lastSeenAt ? (0, h.relTime)(t.lastSeenAt) : '\u2014']
                })]
              }), (0, p.jsx)(d.Ionicons, {
                name: l ? 'chevron-up' : 'chevron-down',
                size: 17,
                color: y.colors.faint
              })]
            }), l && (0, p.jsxs)(c.default, {
              style: {
                marginTop: 13,
                borderTopWidth: 1,
                borderTopColor: y.colors.line,
                paddingTop: 12
              },
              children: [(0, p.jsxs)(c.default, {
                style: {
                  flexDirection: 'row',
                  gap: 8
                },
                children: [(0, p.jsx)(b, {
                  label: "\u5fc3\u7387",
                  value: null != n?.hr ? `${n.hr}` : '\u2014',
                  unit: "bpm"
                }), (0, p.jsx)(b, {
                  label: "\u8840\u6c27",
                  value: null != n?.spo2 ? `${n.spo2}` : '\u2014',
                  unit: "%"
                }), (0, p.jsx)(b, {
                  label: "\u7535\u91cf",
                  value: `${n?.battery??t.battery??'\u2014'}`,
                  unit: "%"
                })]
              }), !!t.linked && (0, p.jsxs)(c.default, {
                style: S.linked,
                children: [(0, p.jsx)(d.Ionicons, {
                  name: "link",
                  size: 14,
                  color: y.colors.teal
                }), (0, p.jsxs)(o.default, {
                  style: {
                    fontSize: 11.5,
                    color: y.colors.sub
                  },
                  children: ["\u5173\u8054", 'aed' === t.linked.kind ? ' AED' : '\u8f66\u8f86', "\uff1a", t.linked.name, " \xb7 \u7535\u91cf ", t.linked.battery, "%"]
                })]
              }), !!P?.events?.length && (0, p.jsxs)(c.default, {
                style: {
                  marginTop: 10
                },
                children: [(0, p.jsx)(o.default, {
                  style: {
                    fontSize: 11,
                    color: y.colors.faint,
                    marginBottom: 4
                  },
                  children: "\u8bbe\u5907\u4e8b\u4ef6"
                }), P.events.slice(0, 4).map(e => (0, p.jsxs)(o.default, {
                  style: {
                    fontSize: 10.5,
                    color: 'critical' === e.level ? y.colors.primary : y.colors.sub,
                    marginBottom: 3
                  },
                  children: ["\xb7 ", (0, h.dateTime)(e.createdAt), " ", e.message]
                }, e.id))]
              }), 'mine' === e && (0, p.jsxs)(c.default, {
                style: {
                  flexDirection: 'row',
                  gap: 9,
                  marginTop: 12
                },
                children: [(0, p.jsx)(f.Btn, {
                  small: !0,
                  label: "\u6d4b\u8bd5\u544a\u8b66",
                  variant: "teal",
                  icon: "notifications",
                  onPress: () => _(t),
                  loading: 'test' === F,
                  style: {
                    flex: 1
                  }
                }), (0, p.jsx)(f.Btn, {
                  small: !0,
                  label: "\u89e3\u7ed1\u8bbe\u5907",
                  variant: "ghost",
                  onPress: () => E(t),
                  style: {
                    flex: 1
                  }
                })]
              })]
            })]
          })
        }, t.id)
      })]
    })
  }

  function b({
    label: e,
    value: t,
    unit: l
  }) {
    return (0, p.jsxs)(c.default, {
      style: S.vital,
      children: [(0, p.jsxs)(o.default, {
        style: {
          fontSize: 18,
          fontWeight: '900',
          color: y.colors.ink
        },
        children: [t, (0, p.jsxs)(o.default, {
          style: {
            fontSize: 9,
            color: y.colors.faint
          },
          children: [" ", l]
        })]
      }), (0, p.jsx)(o.default, {
        style: {
          fontSize: 9.5,
          color: y.colors.faint,
          marginTop: 2
        },
        children: e
      })]
    })
  }
  const S = n.default.create({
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
      backgroundColor: y.colors.primarySoft
    },
    segText: {
      fontSize: 12,
      color: y.colors.sub,
      fontWeight: '700'
    },
    icon: {
      width: 46,
      height: 46,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center'
    },
    vital: {
      flex: 1,
      backgroundColor: '#F8F9FA',
      borderRadius: 11,
      paddingVertical: 9,
      alignItems: 'center'
    },
    linked: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: y.colors.tealSoft,
      borderRadius: 9,
      padding: 8,
      marginTop: 9
    }
  })
}, 772, [12, 101, 245, 28, 188, 109, 791, 788, 792, 796, 798, 789, 6]);