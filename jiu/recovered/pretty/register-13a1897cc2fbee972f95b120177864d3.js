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
      return j
    }
  });
  var t = r(d[0]),
    n = e(r(d[1])),
    l = e(r(d[2])),
    o = e(r(d[3])),
    s = e(r(d[4])),
    c = r(d[5]),
    u = r(d[6]),
    f = r(d[7]),
    h = r(d[8]),
    p = r(d[9]),
    x = r(d[10]),
    y = r(d[11]);

  function j() {
    const e = (0, c.useRouter)(),
      {
        register: l
      } = (0, p.useAuth)(),
      [j, S] = (0, t.useState)(''),
      [b, C] = (0, t.useState)(''),
      [z, k] = (0, t.useState)(''),
      [A, v] = (0, t.useState)(''),
      [B, _] = (0, t.useState)(!0),
      [w, P] = (0, t.useState)(!1),
      [R, E] = (0, t.useState)('');
    return (0, y.jsxs)(f.Screen, {
      bg: "#fff",
      children: [(0, y.jsx)(f.TopBar, {
        title: "\u521b\u5efa\u8d26\u53f7",
        subtitle: "\u52a0\u5165\u793e\u533a\u6025\u6551\u4e92\u52a9\u7f51\u7edc"
      }), (0, y.jsxs)(s.default, {
        style: {
          alignItems: 'center',
          marginTop: 6,
          marginBottom: 22
        },
        children: [(0, y.jsx)(h.BrandMark, {
          size: 72
        }), (0, y.jsx)(f.AppText, {
          style: {
            fontSize: 19,
            fontWeight: '900',
            marginTop: 12,
            letterSpacing: 2
          },
          children: "\u667a\u62a4\u65b9\u821f"
        }), (0, y.jsx)(f.AppText, {
          style: {
            fontSize: 10.5,
            color: x.colors.teal,
            letterSpacing: 2,
            fontWeight: '700',
            marginTop: 5
          },
          children: "\u9752\u5fc3\u5b88\u62a4 \xb7 SMART RESCUE"
        })]
      }), (0, y.jsx)(f.Field, {
        label: "\u59d3\u540d",
        placeholder: "\u7528\u4e8e\u547c\u6551\u4e0e\u6551\u63f4\u5bf9\u63a5",
        value: j,
        onChangeText: S
      }), (0, y.jsx)(f.Field, {
        label: "\u624b\u673a\u53f7",
        placeholder: "11 \u4f4d\u624b\u673a\u53f7",
        keyboardType: "phone-pad",
        maxLength: 11,
        value: b,
        onChangeText: C
      }), (0, y.jsx)(f.Field, {
        label: "\u8bbe\u7f6e\u5bc6\u7801",
        placeholder: "\u81f3\u5c11 6 \u4f4d",
        secureTextEntry: !0,
        value: z,
        onChangeText: k
      }), (0, y.jsx)(f.Field, {
        label: "\u786e\u8ba4\u5bc6\u7801",
        placeholder: "\u518d\u6b21\u8f93\u5165\u5bc6\u7801",
        secureTextEntry: !0,
        value: A,
        onChangeText: v
      }), (0, y.jsxs)(n.default, {
        onPress: () => _(!B),
        style: T.agree,
        children: [(0, y.jsx)(s.default, {
          style: [T.check, B && {
            backgroundColor: x.colors.primary,
            borderColor: x.colors.primary
          }],
          children: B && (0, y.jsx)(u.Ionicons, {
            name: "checkmark",
            size: 12,
            color: "#fff"
          })
        }), (0, y.jsx)(f.AppText, {
          style: {
            flex: 1,
            fontSize: 11.5,
            color: x.colors.sub,
            lineHeight: 18
          },
          children: "\u6211\u5df2\u9605\u8bfb\u5e76\u540c\u610f\u300a\u7528\u6237\u534f\u8bae\u300b\u4e0e\u300a\u9690\u79c1\u653f\u7b56\u300b\uff0c\u6388\u6743\u5e73\u53f0\u5728\u7d27\u6025\u60c5\u51b5\u4e0b\u4f7f\u7528\u6211\u7684\u4f4d\u7f6e\u4e0e\u5065\u5eb7\u4fe1\u606f\u8fdb\u884c\u6551\u63f4\u8c03\u5ea6\u3002"
        })]
      }), !!R && (0, y.jsx)(o.default, {
        style: {
          color: x.colors.primary,
          fontSize: 12,
          marginBottom: 10
        },
        children: R
      }), (0, y.jsx)(f.Btn, {
        label: "\u6ce8\u518c\u5e76\u767b\u5f55",
        onPress: async () => {
          if (!j.trim()) return E('\u8bf7\u586b\u5199\u59d3\u540d');
          if (!/^1\d{10}$/.test(b.trim())) return E('\u8bf7\u8f93\u5165 11 \u4f4d\u624b\u673a\u53f7');
          if (z.length < 6) return E('\u5bc6\u7801\u81f3\u5c11 6 \u4f4d');
          if (z !== A) return E('\u4e24\u6b21\u8f93\u5165\u7684\u5bc6\u7801\u4e0d\u4e00\u81f4');
          if (!B) return E('\u8bf7\u5148\u9605\u8bfb\u5e76\u540c\u610f\u7528\u6237\u534f\u8bae');
          P(!0), E('');
          try {
            await l({
              name: j.trim(),
              phone: b.trim(),
              password: z
            }), e.replace('/')
          } catch (e) {
            E(e?.message || '\u6ce8\u518c\u5931\u8d25')
          } finally {
            P(!1)
          }
        },
        loading: w,
        style: {
          marginTop: 4
        }
      }), (0, y.jsxs)(s.default, {
        style: {
          flexDirection: 'row',
          justifyContent: 'center',
          marginTop: 16,
          gap: 4
        },
        children: [(0, y.jsx)(f.AppText, {
          style: {
            color: x.colors.sub,
            fontSize: 12.5
          },
          children: "\u5df2\u6709\u8d26\u53f7\uff1f"
        }), (0, y.jsx)(o.default, {
          onPress: () => e.back(),
          style: {
            color: x.colors.primary,
            fontSize: 12.5,
            fontWeight: '800'
          },
          children: "\u8fd4\u56de\u767b\u5f55"
        })]
      }), (0, y.jsxs)(f.AppText, {
        style: {
          fontSize: 10.5,
          color: x.colors.faint,
          textAlign: 'center',
          marginTop: 24,
          lineHeight: 17
        },
        children: ["\u6ce8\u518c\u540e\u53ef\u5728\u300c\u6211\u7684\u300d\u4e2d\u5b8c\u5584\u5065\u5eb7\u6863\u6848\u4e0e\u7d27\u6025\u8054\u7cfb\u4eba", '\n', "\u7d27\u6025\u60c5\u51b5\u8bf7\u7b2c\u4e00\u65f6\u95f4\u62e8\u6253 120"]
      })]
    })
  }
  const T = l.default.create({
    agree: {
      flexDirection: 'row',
      gap: 9,
      alignItems: 'flex-start',
      marginBottom: 16,
      paddingRight: 6
    },
    check: {
      width: 19,
      height: 19,
      borderRadius: 6,
      borderWidth: 1.5,
      borderColor: x.colors.lineStrong,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 1
    }
  })
}, 780, [12, 245, 28, 188, 109, 788, 791, 792, 793, 795, 789, 6]);