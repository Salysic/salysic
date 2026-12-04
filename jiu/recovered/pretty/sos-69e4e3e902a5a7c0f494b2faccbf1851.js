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
      return w
    }
  });
  var t = r(_d[0]),
    o = e(r(_d[1])),
    l = e(r(_d[2])),
    n = e(r(_d[3])),
    s = e(r(_d[4])),
    c = e(r(_d[5])),
    d = e(r(_d[6])),
    f = e(r(_d[7])),
    u = r(_d[8]),
    h = r(_d[9]),
    p = r(_d[10]),
    x = r(_d[11]),
    y = r(_d[12]),
    j = r(_d[13]),
    b = r(_d[14]),
    S = r(_d[15]),
    z = r(_d[16]),
    I = r(_d[17]);

  function w() {
    const e = (0, p.useRouter)(),
      [s, w] = (0, t.useState)(!1),
      [T, R] = (0, t.useState)([]),
      k = (0, t.useRef)(!1);
    (0, t.useEffect)(() => {
      (0, b.api)('/contacts').then(e => R(e.items || [])).catch(() => {})
    }, []);
    const P = T.filter(e => e.phone).slice(0, 2);
    return (0, I.jsx)(u.LinearGradient, {
      colors: ['#C8102E', '#8F0A20'],
      start: {
        x: 0,
        y: 0
      },
      end: {
        x: .7,
        y: 1
      },
      style: {
        flex: 1
      },
      children: (0, I.jsxs)(x.SafeAreaView, {
        style: {
          flex: 1
        },
        edges: ['top', 'bottom'],
        children: [(0, I.jsxs)(d.default, {
          style: C.top,
          children: [(0, I.jsx)(n.default, {
            onPress: () => e.back(),
            style: C.close,
            hitSlop: 10,
            children: (0, I.jsx)(h.Ionicons, {
              name: "close",
              size: 22,
              color: "#fff"
            })
          }), (0, I.jsx)(j.BrandLockup, {
            compact: !0,
            light: !0
          }), (0, I.jsx)(d.default, {
            style: {
              width: 38
            }
          })]
        }), (0, I.jsxs)(d.default, {
          style: C.head,
          children: [(0, I.jsx)(c.default, {
            style: C.title,
            children: "\u7d27\u6025\u547c\u6551"
          }), (0, I.jsx)(c.default, {
            style: C.sub,
            children: "\u6309\u4f4f\u4e0b\u65b9\u6309\u94ae 2 \u79d2\uff0c\u81ea\u52a8\u53d1\u9001\u5b9a\u4f4d\u5e76\u901a\u77e5\u9644\u8fd1\u6551\u63f4\u529b\u91cf"
          })]
        }), (0, I.jsxs)(d.default, {
          style: C.sheet,
          children: [(0, I.jsx)(d.default, {
            style: {
              alignItems: 'center'
            },
            children: s ? (0, I.jsxs)(d.default, {
              style: {
                height: 246,
                alignItems: 'center',
                justifyContent: 'center'
              },
              children: [(0, I.jsx)(f.default, {
                color: z.colors.primary,
                size: "large"
              }), (0, I.jsx)(c.default, {
                style: {
                  marginTop: 14,
                  fontSize: 15,
                  fontWeight: '800'
                },
                children: "\u6b63\u5728\u53d1\u51fa\u547c\u6551\u2026"
              }), (0, I.jsx)(c.default, {
                style: {
                  marginTop: 5,
                  fontSize: 11.5,
                  color: z.colors.sub
                },
                children: "\u6b63\u5728\u83b7\u53d6\u5b9a\u4f4d\u5e76\u901a\u77e5\u6551\u63f4\u529b\u91cf"
              })]
            }) : (0, I.jsx)(y.SosButton, {
              onComplete: async () => {
                if (!k.current && !s) {
                  k.current = !0, w(!0);
                  try {
                    const t = await (0, S.getFix)(),
                      o = await (0, b.api)('/incidents', {
                        method: 'POST',
                        body: {
                          lat: t.lat,
                          lng: t.lng,
                          accuracy: t.accuracy,
                          source: 'app'
                        },
                        headers: {
                          'x-idempotency-key': `sos-${Date.now()}`
                        }
                      });
                    e.replace(`/incident/${o.incident.id}?fresh=1`)
                  } catch (e) {
                    k.current = !1, w(!1), o.default.alert('\u547c\u6551\u53d1\u9001\u5931\u8d25', e?.message || '\u8bf7\u7acb\u5373\u62e8\u6253 120', [{
                      text: '\u53d6\u6d88',
                      style: 'cancel'
                    }, {
                      text: '\u62e8\u6253 120',
                      onPress: () => l.default.openURL('tel:120').catch(() => {})
                    }])
                  }
                }
              },
              size: 206,
              label: "\u957f\u6309 2 \u79d2\u547c\u6551",
              sub: "SOS"
            })
          }), (0, I.jsxs)(d.default, {
            style: C.tip,
            children: [(0, I.jsx)(h.Ionicons, {
              name: "information-circle",
              size: 15,
              color: z.colors.teal
            }), (0, I.jsx)(c.default, {
              style: {
                flex: 1,
                fontSize: 11.5,
                color: z.colors.sub,
                lineHeight: 18
              },
              children: "\u53d1\u9001\u540e\uff0c\u5e73\u53f0\u4f1a\u5c31\u8fd1\u8c03\u5ea6\u6025\u6551\u8f66\u8f86\u4e0e\u6301\u8bc1\u6551\u62a4\u5458\uff0c\u5e76\u5411\u60a8\u7684\u7d27\u6025\u8054\u7cfb\u4eba\u53d1\u9001\u901a\u77e5\u3002"
            })]
          }), (0, I.jsxs)(n.default, {
            style: C.call120,
            onPress: () => l.default.openURL('tel:120').catch(() => {}),
            children: [(0, I.jsx)(d.default, {
              style: C.call120Icon,
              children: (0, I.jsx)(h.Ionicons, {
                name: "call",
                size: 19,
                color: "#fff"
              })
            }), (0, I.jsxs)(d.default, {
              style: {
                flex: 1
              },
              children: [(0, I.jsx)(c.default, {
                style: {
                  fontSize: 15,
                  fontWeight: '900',
                  color: '#fff'
                },
                children: "\u76f4\u63a5\u62e8\u6253 120"
              }), (0, I.jsx)(c.default, {
                style: {
                  fontSize: 11,
                  color: 'rgba(255,255,255,0.78)',
                  marginTop: 2
                },
                children: "\u5371\u53ca\u751f\u547d\u65f6\u8bf7\u4f18\u5148\u62e8\u6253\u6025\u6551\u7535\u8bdd"
              })]
            }), (0, I.jsx)(h.Ionicons, {
              name: "chevron-forward",
              size: 18,
              color: "rgba(255,255,255,0.8)"
            })]
          }), (0, I.jsxs)(d.default, {
            style: {
              marginTop: 14
            },
            children: [(0, I.jsx)(c.default, {
              style: {
                fontSize: 12,
                fontWeight: '800',
                color: z.colors.ink,
                marginBottom: 4
              },
              children: "\u7d27\u6025\u8054\u7cfb\u4eba"
            }), 0 === P.length ? (0, I.jsxs)(n.default, {
              onPress: () => e.push('/contacts'),
              style: C.addContact,
              children: [(0, I.jsx)(h.Ionicons, {
                name: "add-circle-outline",
                size: 17,
                color: z.colors.primary
              }), (0, I.jsx)(c.default, {
                style: {
                  color: z.colors.primary,
                  fontSize: 12.5,
                  fontWeight: '700'
                },
                children: "\u6dfb\u52a0\u7d27\u6025\u8054\u7cfb\u4eba\uff0c\u547c\u6551\u65f6\u540c\u6b65\u901a\u77e5"
              })]
            }) : P.map(e => (0, I.jsxs)(n.default, {
              style: C.contact,
              onPress: () => l.default.openURL(`tel:${e.phone}`).catch(() => {}),
              children: [(0, I.jsx)(d.default, {
                style: C.contactAvatar,
                children: (0, I.jsx)(c.default, {
                  style: {
                    color: z.colors.teal,
                    fontWeight: '900'
                  },
                  children: e.name.slice(0, 1)
                })
              }), (0, I.jsxs)(d.default, {
                style: {
                  flex: 1
                },
                children: [(0, I.jsx)(c.default, {
                  style: {
                    fontSize: 13.5,
                    fontWeight: '800'
                  },
                  children: e.name
                }), (0, I.jsxs)(c.default, {
                  style: {
                    fontSize: 10.5,
                    color: z.colors.faint,
                    marginTop: 2
                  },
                  children: [e.relation || '\u7d27\u6025\u8054\u7cfb\u4eba', " \xb7 ", e.phone]
                })]
              }), (0, I.jsx)(h.Ionicons, {
                name: "call-outline",
                size: 18,
                color: z.colors.teal
              })]
            }, e.id))]
          }), (0, I.jsx)(c.default, {
            style: C.disclaimer,
            children: "\u667a\u62a4\u65b9\u821f\u63d0\u4f9b\u6025\u6551\u4fe1\u606f\u4e0e\u8c03\u5ea6\u8f85\u52a9\uff0c\u4e0d\u66ff\u4ee3 120 \u4e13\u4e1a\u6025\u6551"
          })]
        })]
      })
    })
  }
  const C = s.default.create({
    top: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingTop: 6
    },
    close: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: 'rgba(255,255,255,0.18)',
      alignItems: 'center',
      justifyContent: 'center'
    },
    head: {
      alignItems: 'center',
      paddingTop: 22,
      paddingBottom: 20
    },
    title: {
      color: '#fff',
      fontSize: 27,
      fontWeight: '900',
      letterSpacing: 4
    },
    sub: {
      color: 'rgba(255,255,255,0.76)',
      fontSize: 11.5,
      marginTop: 8,
      textAlign: 'center',
      paddingHorizontal: 44,
      lineHeight: 18
    },
    sheet: {
      flex: 1,
      width: '100%',
      maxWidth: 560,
      alignSelf: 'center',
      backgroundColor: '#fff',
      borderTopLeftRadius: 30,
      borderTopRightRadius: 30,
      paddingHorizontal: 20,
      paddingTop: 18,
      ...z.shadow.card
    },
    tip: {
      flexDirection: 'row',
      gap: 7,
      backgroundColor: z.colors.tealSoft,
      borderRadius: 12,
      padding: 11,
      marginTop: 4
    },
    call120: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      backgroundColor: z.colors.primary,
      borderRadius: 16,
      padding: 13,
      marginTop: 14
    },
    call120Icon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: 'rgba(255,255,255,0.17)',
      alignItems: 'center',
      justifyContent: 'center'
    },
    addContact: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingVertical: 12
    },
    contact: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      paddingVertical: 10
    },
    contactAvatar: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: z.colors.tealSoft,
      alignItems: 'center',
      justifyContent: 'center'
    },
    disclaimer: {
      textAlign: 'center',
      color: z.colors.faint,
      fontSize: 10,
      marginTop: 16
    }
  })
}, 784, [12, 101, 221, 245, 28, 188, 109, 228, 790, 791, 788, 271, 794, 793, 796, 797, 789, 6]);