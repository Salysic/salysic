__d(function(g, r, i, _a, m, _e, d) {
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
    a = e(r(d[2])),
    o = e(r(d[3])),
    s = e(r(d[4])),
    n = e(r(d[5])),
    c = r(d[6]),
    u = r(d[7]),
    p = r(d[8]),
    f = r(d[9]),
    h = r(d[10]),
    x = r(d[11]),
    j = r(d[12]);
  const b = ['\u7ea2\u5341\u5b57\u6551\u62a4\u5458\u8bc1', 'AHA \u6025\u6551\u8bc1\u4e66', '\u533b\u5e08\u6267\u4e1a\u8bc1', '\u62a4\u58eb\u6267\u4e1a\u8bc1'];

  function y() {
    const [e, o] = (0, t.useState)(null), [y, C] = (0, t.useState)([]), [I, T] = (0, t.useState)({
      realName: '',
      phone: '',
      placeId: '',
      certType: b[0],
      certNo: '',
      certIssuer: ''
    }), [z, w] = (0, t.useState)(!0), [k, N] = (0, t.useState)(!1), B = (0, t.useCallback)(async () => {
      const [e, t] = await Promise.all([(0, f.api)('/rescuer/application').catch(() => ({
        application: null
      })), (0, f.api)('/places').catch(() => ({
        items: []
      }))]);
      o(e.application || null), C(t.items || []), t.items?.length && T(e => ({
        ...e,
        placeId: e.placeId || t.items[0].id
      })), w(!1)
    }, []);
    (0, u.useFocusEffect)((0, t.useCallback)(() => {
      B()
    }, [B]));
    if (z) return (0, j.jsxs)(p.Screen, {
      children: [(0, j.jsx)(p.TopBar, {
        title: "\u6551\u62a4\u5458\u8ba4\u8bc1"
      }), (0, j.jsx)(p.Loading, {})]
    });
    if (e) {
      const t = 'approved' === e.status ? 'green' : 'rejected' === e.status ? 'red' : 'amber';
      return (0, j.jsxs)(p.Screen, {
        children: [(0, j.jsx)(p.TopBar, {
          title: "\u6551\u62a4\u5458\u8ba4\u8bc1",
          subtitle: "\u8d44\u8d28\u5ba1\u6838\u72b6\u6001"
        }), (0, j.jsxs)(p.Card, {
          style: {
            alignItems: 'center',
            paddingVertical: 26
          },
          children: [(0, j.jsx)(n.default, {
            style: [v.statusIcon, {
              backgroundColor: 'green' === t ? x.colors.greenSoft : 'red' === t ? x.colors.primarySoft : x.colors.amberSoft
            }],
            children: (0, j.jsx)(c.Ionicons, {
              name: 'approved' === e.status ? 'shield-checkmark' : 'rejected' === e.status ? 'close-circle' : 'time',
              size: 36,
              color: 'green' === t ? x.colors.green : 'red' === t ? x.colors.primary : x.colors.amber
            })
          }), (0, j.jsx)(s.default, {
            style: {
              fontSize: 18,
              fontWeight: '900',
              marginTop: 12
            },
            children: 'approved' === e.status ? '\u8ba4\u8bc1\u5df2\u901a\u8fc7' : 'rejected' === e.status ? '\u8ba4\u8bc1\u672a\u901a\u8fc7' : '\u5ba1\u6838\u4e2d'
          }), (0, j.jsx)(s.default, {
            style: {
              fontSize: 11.5,
              color: x.colors.sub,
              marginTop: 6,
              textAlign: 'center',
              paddingHorizontal: 20
            },
            children: 'pending' === e.status ? '\u7ba1\u7406\u5458\u6b63\u5728\u6838\u5bf9\u60a8\u7684\u8d44\u8d28\u6750\u6599\uff0c\u8bf7\u8010\u5fc3\u7b49\u5f85\u3002' : e.reviewNote || '\u5982\u6709\u7591\u95ee\u8bf7\u8054\u7cfb\u8f96\u533a\u7ba1\u7406\u5458\u3002'
          })]
        }), (0, j.jsxs)(p.Card, {
          style: {
            marginTop: 12
          },
          children: [(0, j.jsx)(S, {
            label: "\u771f\u5b9e\u59d3\u540d",
            value: e.realName
          }), (0, j.jsx)(S, {
            label: "\u8bc1\u4e66\u7c7b\u578b",
            value: e.certType || '\u2014'
          }), (0, j.jsx)(S, {
            label: "\u8bc1\u4e66\u7f16\u53f7",
            value: e.certNo
          }), (0, j.jsx)(S, {
            label: "\u53d1\u8bc1\u673a\u6784",
            value: e.certIssuer || '\u2014'
          }), (0, j.jsx)(S, {
            label: "\u6240\u5c5e\u8f96\u533a",
            value: e.place || '\u2014'
          }), (0, j.jsx)(S, {
            label: "\u63d0\u4ea4\u65f6\u95f4",
            value: (0, h.dateOnly)(e.createdAt)
          })]
        })]
      })
    }
    return (0, j.jsxs)(p.Screen, {
      children: [(0, j.jsx)(p.TopBar, {
        title: "\u6551\u62a4\u5458\u8ba4\u8bc1",
        subtitle: "\u63d0\u4ea4\u771f\u5b9e\u8d44\u8d28\uff0c\u83b7\u5f97\u6551\u63f4\u6d3e\u5355\u8d44\u683c"
      }), (0, j.jsxs)(n.default, {
        style: v.tip,
        children: [(0, j.jsx)(c.Ionicons, {
          name: "information-circle",
          size: 16,
          color: x.colors.teal
        }), (0, j.jsx)(s.default, {
          style: {
            flex: 1,
            fontSize: 11,
            color: x.colors.sub,
            lineHeight: 17
          },
          children: "\u5e73\u53f0\u4f1a\u4fdd\u62a4\u60a8\u7684\u8bc1\u4ef6\u4fe1\u606f\uff0c\u4ec5\u7528\u4e8e\u8d44\u8d28\u5ba1\u6838\u4e0e\u6551\u63f4\u8c03\u5ea6\u3002"
        })]
      }), (0, j.jsxs)(p.Card, {
        children: [(0, j.jsx)(p.Field, {
          label: "\u771f\u5b9e\u59d3\u540d",
          placeholder: "\u4e0e\u8bc1\u4ef6\u4e00\u81f4",
          value: I.realName,
          onChangeText: e => T({
            ...I,
            realName: e
          })
        }), (0, j.jsx)(p.Field, {
          label: "\u8054\u7cfb\u7535\u8bdd",
          placeholder: "\u7528\u4e8e\u4efb\u52a1\u901a\u77e5",
          keyboardType: "phone-pad",
          value: I.phone,
          onChangeText: e => T({
            ...I,
            phone: e
          })
        }), (0, j.jsx)(s.default, {
          style: {
            fontSize: 12,
            color: x.colors.sub,
            fontWeight: '700',
            marginBottom: 7
          },
          children: "\u6240\u5c5e\u8f96\u533a"
        }), (0, j.jsx)(n.default, {
          style: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 14
          },
          children: y.map(e => (0, j.jsx)(a.default, {
            onPress: () => T({
              ...I,
              placeId: e.id
            }),
            style: [v.chip, I.placeId === e.id && v.chipOn],
            children: (0, j.jsx)(s.default, {
              style: {
                fontSize: 11.5,
                fontWeight: '700',
                color: I.placeId === e.id ? '#fff' : x.colors.ink
              },
              children: e.name
            })
          }, e.id))
        }), (0, j.jsx)(s.default, {
          style: {
            fontSize: 12,
            color: x.colors.sub,
            fontWeight: '700',
            marginBottom: 7
          },
          children: "\u8bc1\u4e66\u7c7b\u578b"
        }), (0, j.jsx)(n.default, {
          style: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 14
          },
          children: b.map(e => (0, j.jsx)(a.default, {
            onPress: () => T({
              ...I,
              certType: e
            }),
            style: [v.chip, I.certType === e && v.chipOn],
            children: (0, j.jsx)(s.default, {
              style: {
                fontSize: 11.5,
                fontWeight: '700',
                color: I.certType === e ? '#fff' : x.colors.ink
              },
              children: e
            })
          }, e))
        }), (0, j.jsx)(p.Field, {
          label: "\u8bc1\u4e66\u7f16\u53f7",
          placeholder: "\u8bf7\u8f93\u5165\u8bc1\u4e66\u7f16\u53f7",
          value: I.certNo,
          onChangeText: e => T({
            ...I,
            certNo: e
          })
        }), (0, j.jsx)(p.Field, {
          label: "\u53d1\u8bc1\u673a\u6784",
          placeholder: "\u5982\uff1a\u4e2d\u56fd\u7ea2\u5341\u5b57\u4f1a",
          value: I.certIssuer,
          onChangeText: e => T({
            ...I,
            certIssuer: e
          })
        }), (0, j.jsx)(p.Btn, {
          label: k ? '\u63d0\u4ea4\u4e2d\u2026' : '\u63d0\u4ea4\u8d44\u8d28\u8ba4\u8bc1',
          onPress: async () => {
            if (I.realName && I.phone && I.certNo && I.placeId) {
              N(!0);
              try {
                await (0, f.api)('/rescuer/application', {
                  method: 'POST',
                  body: I
                }), l.default.alert('\u63d0\u4ea4\u6210\u529f', '\u8d44\u8d28\u8ba4\u8bc1\u5df2\u63d0\u4ea4\uff0c\u7ba1\u7406\u5458\u5ba1\u6838\u540e\u4f1a\u901a\u77e5\u60a8\u3002'), await B()
              } catch (e) {
                l.default.alert('\u63d0\u4ea4\u5931\u8d25', e?.message || '')
              } finally {
                N(!1)
              }
            } else l.default.alert('\u8bf7\u586b\u5199\u5b8c\u6574', '\u59d3\u540d\u3001\u7535\u8bdd\u3001\u8bc1\u4e66\u7f16\u53f7\u4e0e\u8f96\u533a\u4e3a\u5fc5\u586b\u9879')
          },
          loading: k
        })]
      })]
    })
  }

  function S({
    label: e,
    value: t
  }) {
    return (0, j.jsxs)(n.default, {
      style: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 6
      },
      children: [(0, j.jsx)(s.default, {
        style: {
          fontSize: 12,
          color: x.colors.faint
        },
        children: e
      }), (0, j.jsx)(s.default, {
        style: {
          fontSize: 12,
          fontWeight: '600'
        },
        children: t
      })]
    })
  }
  const v = o.default.create({
    statusIcon: {
      width: 74,
      height: 74,
      borderRadius: 37,
      alignItems: 'center',
      justifyContent: 'center'
    },
    tip: {
      flexDirection: 'row',
      gap: 7,
      backgroundColor: x.colors.tealSoft,
      borderRadius: 12,
      padding: 11,
      marginBottom: 14
    },
    chip: {
      paddingHorizontal: 11,
      paddingVertical: 8,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: x.colors.line,
      backgroundColor: '#fff'
    },
    chipOn: {
      backgroundColor: x.colors.teal,
      borderColor: x.colors.teal
    }
  })
}, 781, [12, 101, 245, 28, 188, 109, 791, 788, 792, 796, 798, 789, 6]);