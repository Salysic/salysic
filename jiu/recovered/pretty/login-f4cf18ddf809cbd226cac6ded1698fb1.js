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
      return T
    }
  });
  var o = r(d[0]),
    t = e(r(d[1])),
    l = e(r(d[2]));
  r(d[3]);
  var n = e(r(d[4])),
    s = e(r(d[5])),
    c = e(r(d[6])),
    p = e(r(d[7])),
    u = r(d[8]),
    f = r(d[9]),
    h = r(d[10]),
    x = r(d[11]),
    y = r(d[12]),
    j = r(d[13]),
    b = r(d[14]),
    S = r(d[15]);

  function T() {
    const e = (0, u.useRouter)(),
      {
        login: s
      } = (0, j.useAuth)(),
      [T, z] = (0, o.useState)(''),
      [C, A] = (0, o.useState)(''),
      [v, B] = (0, o.useState)(!1),
      [W, k] = (0, o.useState)(!1),
      [R, I] = (0, o.useState)('');
    return (0, S.jsx)(x.Screen, {
      bg: "#FFFFFF",
      edges: ['top'],
      children: (0, S.jsxs)(l.default, {
        behavior: void 0,
        children: [(0, S.jsxs)(p.default, {
          style: F.hero,
          children: [(0, S.jsx)(p.default, {
            style: F.halo
          }), (0, S.jsx)(y.BrandMark, {
            size: 104
          }), (0, S.jsx)(x.AppText, {
            style: F.name,
            children: "\u667a\u62a4\u65b9\u821f"
          }), (0, S.jsx)(x.AppText, {
            style: F.slogan,
            children: "\u9752\u5fc3\u5b88\u62a4 \xb7 SMART RESCUE"
          }), (0, S.jsx)(x.AppText, {
            style: F.tagline,
            children: "\u8ba9\u6bcf\u4e00\u6b21\u547c\u6551\uff0c\u90fd\u6709\u4eba\u56de\u5e94"
          })]
        }), (0, S.jsxs)(p.default, {
          style: F.card,
          children: [(0, S.jsx)(x.Field, {
            label: "\u624b\u673a\u53f7 / \u90ae\u7bb1",
            placeholder: "\u8bf7\u8f93\u5165\u767b\u5f55\u8d26\u53f7",
            autoCapitalize: "none",
            keyboardType: "default",
            value: T,
            onChangeText: z
          }), (0, S.jsxs)(p.default, {
            style: {
              marginBottom: 14
            },
            children: [(0, S.jsx)(x.AppText, {
              style: {
                fontSize: 12,
                color: b.colors.sub,
                fontWeight: '700',
                marginBottom: 7
              },
              children: "\u5bc6\u7801"
            }), (0, S.jsxs)(p.default, {
              style: F.passWrap,
              children: [(0, S.jsx)(x.Field, {
                placeholder: "\u8bf7\u8f93\u5165\u5bc6\u7801",
                secureTextEntry: !v,
                value: C,
                onChangeText: A,
                style: {
                  borderWidth: 0,
                  backgroundColor: 'transparent',
                  paddingRight: 40,
                  marginBottom: 0
                }
              }), (0, S.jsx)(n.default, {
                onPress: () => B(!v),
                style: F.eye,
                hitSlop: 8,
                children: (0, S.jsx)(h.Ionicons, {
                  name: v ? 'eye-off-outline' : 'eye-outline',
                  size: 19,
                  color: b.colors.faint
                })
              })]
            })]
          }), !!R && (0, S.jsx)(c.default, {
            style: {
              color: b.colors.primary,
              fontSize: 12,
              marginBottom: 10
            },
            children: R
          }), (0, S.jsx)(x.Btn, {
            label: "\u767b \u5f55",
            onPress: async () => {
              if (T.trim() && C) {
                k(!0), I('');
                try {
                  await s(T.trim(), C), e.replace('/')
                } catch (e) {
                  I(e?.message || '\u767b\u5f55\u5931\u8d25')
                } finally {
                  k(!1)
                }
              } else I('\u8bf7\u8f93\u5165\u8d26\u53f7\u548c\u5bc6\u7801')
            },
            loading: W
          }), (0, S.jsxs)(p.default, {
            style: {
              flexDirection: 'row',
              justifyContent: 'center',
              marginTop: 16,
              gap: 4
            },
            children: [(0, S.jsx)(x.AppText, {
              style: {
                color: b.colors.sub,
                fontSize: 12.5
              },
              children: "\u8fd8\u6ca1\u6709\u8d26\u53f7\uff1f"
            }), (0, S.jsx)(c.default, {
              onPress: () => e.push('/register'),
              style: {
                color: b.colors.primary,
                fontSize: 12.5,
                fontWeight: '800'
              },
              children: "\u7acb\u5373\u6ce8\u518c"
            })]
          })]
        }), (0, S.jsx)(n.default, {
          onPress: () => t.default.alert('\u7d27\u6025\u547c\u53eb', '\u662f\u5426\u62e8\u6253 120\uff1f', [{
            text: '\u53d6\u6d88'
          }, {
            text: '\u62e8\u6253 120',
            style: 'destructive',
            onPress: () => e.push('/sos')
          }]),
          style: F.emergency,
          children: (0, S.jsxs)(f.LinearGradient, {
            colors: ['#FCEBEE', '#FFF6F7'],
            start: {
              x: 0,
              y: 0
            },
            end: {
              x: 1,
              y: 0
            },
            style: F.emergencyInner,
            children: [(0, S.jsx)(h.Ionicons, {
              name: "shield-checkmark",
              size: 19,
              color: b.colors.primary
            }), (0, S.jsxs)(p.default, {
              style: {
                flex: 1
              },
              children: [(0, S.jsx)(x.AppText, {
                style: {
                  color: b.colors.primary,
                  fontSize: 13,
                  fontWeight: '800'
                },
                children: "\u7d27\u6025\u60c5\u51b5\uff1f\u76f4\u63a5\u547c\u6551"
              }), (0, S.jsx)(x.AppText, {
                style: {
                  color: '#B45C68',
                  fontSize: 11,
                  marginTop: 2
                },
                children: "\u5e73\u53f0\u5c06\u901a\u77e5\u9644\u8fd1\u6551\u62a4\u5458\u5e76\u8054\u52a8 120"
              })]
            }), (0, S.jsx)(h.Ionicons, {
              name: "chevron-forward",
              size: 17,
              color: b.colors.primary
            })]
          })
        }), (0, S.jsxs)(x.AppText, {
          style: F.legal,
          children: ["\u767b\u5f55\u5373\u4ee3\u8868\u540c\u610f\u300a\u7528\u6237\u534f\u8bae\u300b\u4e0e\u300a\u9690\u79c1\u653f\u7b56\u300b", '\n', "\u5e73\u53f0\u4ec5\u63d0\u4f9b\u6025\u6551\u4fe1\u606f\u8f85\u52a9\uff0c\u7d27\u6025\u60c5\u51b5\u8bf7\u7b2c\u4e00\u65f6\u95f4\u62e8\u6253 120"]
        })]
      })
    })
  }
  const F = s.default.create({
    hero: {
      alignItems: 'center',
      paddingTop: 34,
      paddingBottom: 26
    },
    halo: {
      position: 'absolute',
      top: 10,
      width: 184,
      height: 184,
      borderRadius: 92,
      backgroundColor: '#FFF1F3'
    },
    name: {
      fontSize: 30,
      fontWeight: '900',
      letterSpacing: 5,
      marginTop: 14,
      color: b.colors.ink
    },
    slogan: {
      fontSize: 10,
      letterSpacing: 2.6,
      color: b.colors.teal,
      fontWeight: '800',
      marginTop: 6
    },
    tagline: {
      fontSize: 12,
      color: b.colors.faint,
      marginTop: 10,
      letterSpacing: .6
    },
    card: {
      backgroundColor: '#fff',
      borderRadius: 22,
      padding: 18,
      borderWidth: 1,
      borderColor: b.colors.line,
      marginTop: 4
    },
    passWrap: {
      position: 'relative',
      borderWidth: 1,
      borderColor: b.colors.line,
      borderRadius: 12,
      backgroundColor: '#FAFBFC'
    },
    eye: {
      position: 'absolute',
      right: 12,
      top: 14
    },
    emergency: {
      marginTop: 18
    },
    emergencyInner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 15,
      borderRadius: 16
    },
    legal: {
      textAlign: 'center',
      color: b.colors.faint,
      fontSize: 10,
      lineHeight: 17,
      marginTop: 24
    }
  })
}, 777, [12, 101, 237, 104, 245, 28, 188, 109, 788, 790, 791, 792, 793, 795, 789, 6]);