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
  var l = r(_d[0]),
    t = e(r(_d[1])),
    o = e(r(_d[2])),
    n = e(r(_d[3])),
    s = r(_d[4]),
    d = r(_d[5]),
    u = r(_d[6]),
    c = r(_d[7]),
    h = r(_d[8]),
    p = r(_d[9]);

  function x() {
    const [e, x] = (0, l.useState)({
      name: '',
      age: '',
      blood: '',
      allergy: '',
      history: '',
      meds: ''
    }), [y, f] = (0, l.useState)({
      version: 0,
      updatedAt: null
    }), [b, j] = (0, l.useState)(!0), [v, T] = (0, l.useState)(!1);
    (0, l.useEffect)(() => {
      (0, u.api)('/health').then(e => {
        x({
          name: e.name || '',
          age: e.age || '',
          blood: e.blood || '',
          allergy: e.allergy || '',
          history: e.history || '',
          meds: e.meds || ''
        }), f({
          version: e.version || 0,
          updatedAt: e.updatedAt
        })
      }).finally(() => j(!1))
    }, []);
    return b ? (0, p.jsxs)(d.Screen, {
      children: [(0, p.jsx)(d.TopBar, {
        title: "\u5065\u5eb7\u6863\u6848"
      }), (0, p.jsx)(d.Loading, {})]
    }) : (0, p.jsxs)(d.Screen, {
      children: [(0, p.jsx)(d.TopBar, {
        title: "\u5065\u5eb7\u6863\u6848",
        subtitle: "\u7d27\u6025\u60c5\u51b5\u4e0b\u53ef\u6388\u6743\u6551\u63f4\u4eba\u5458\u67e5\u770b"
      }), (0, p.jsxs)(o.default, {
        style: {
          flexDirection: 'row',
          gap: 8,
          backgroundColor: h.colors.primarySoft,
          borderRadius: 12,
          padding: 11,
          marginBottom: 14
        },
        children: [(0, p.jsx)(s.Ionicons, {
          name: "lock-closed",
          size: 15,
          color: h.colors.primary
        }), (0, p.jsx)(n.default, {
          style: {
            flex: 1,
            fontSize: 11,
            color: '#9B3546',
            lineHeight: 17
          },
          children: "\u5065\u5eb7\u4fe1\u606f\u4ec5\u7528\u4e8e\u6025\u6551\u8c03\u5ea6\uff0c\u9ed8\u8ba4\u4e0d\u516c\u5f00\uff1b\u547c\u6551\u65f6\u53ef\u6388\u6743\u73b0\u573a\u6551\u63f4\u4eba\u5458\u67e5\u770b\u3002"
        })]
      }), (0, p.jsxs)(d.Card, {
        children: [(0, p.jsx)(d.Field, {
          label: "\u59d3\u540d",
          value: e.name,
          onChangeText: l => x({
            ...e,
            name: l
          }),
          placeholder: "\u771f\u5b9e\u59d3\u540d"
        }), (0, p.jsx)(d.Field, {
          label: "\u5e74\u9f84",
          value: e.age,
          onChangeText: l => x({
            ...e,
            age: l
          }),
          placeholder: "\u5982 32",
          keyboardType: "number-pad"
        }), (0, p.jsx)(d.Field, {
          label: "\u8840\u578b",
          value: e.blood,
          onChangeText: l => x({
            ...e,
            blood: l
          }),
          placeholder: "\u5982 A \u578b / Rh \u9634\u6027"
        }), (0, p.jsx)(d.Field, {
          label: "\u8fc7\u654f\u53f2",
          value: e.allergy,
          onChangeText: l => x({
            ...e,
            allergy: l
          }),
          placeholder: "\u836f\u7269\u3001\u98df\u7269\u7b49\u8fc7\u654f\u539f",
          multiline: !0
        }), (0, p.jsx)(d.Field, {
          label: "\u65e2\u5f80\u75c5\u53f2",
          value: e.history,
          onChangeText: l => x({
            ...e,
            history: l
          }),
          placeholder: "\u5982\u9ad8\u8840\u538b\u3001\u7cd6\u5c3f\u75c5\u3001\u5fc3\u810f\u75c5",
          multiline: !0
        }), (0, p.jsx)(d.Field, {
          label: "\u957f\u671f\u7528\u836f",
          value: e.meds,
          onChangeText: l => x({
            ...e,
            meds: l
          }),
          placeholder: "\u836f\u7269\u540d\u79f0\u4e0e\u5242\u91cf",
          multiline: !0
        }), (0, p.jsx)(d.Btn, {
          label: v ? '\u4fdd\u5b58\u4e2d\u2026' : '\u4fdd\u5b58\u5065\u5eb7\u6863\u6848',
          onPress: async () => {
            T(!0);
            try {
              const l = await (0, u.api)('/health', {
                method: 'PUT',
                body: e
              });
              f({
                version: l.version || y.version + 1,
                updatedAt: (new Date).toISOString()
              }), t.default.alert('\u5df2\u4fdd\u5b58', '\u5065\u5eb7\u6863\u6848\u5df2\u66f4\u65b0\uff0c\u7d27\u6025\u60c5\u51b5\u4e0b\u53ef\u6388\u6743\u6551\u63f4\u4eba\u5458\u67e5\u770b\u3002')
            } catch (e) {
              t.default.alert('\u4fdd\u5b58\u5931\u8d25', e?.message || '')
            } finally {
              T(!1)
            }
          },
          loading: v
        }), (0, p.jsxs)(d.AppText, {
          style: {
            textAlign: 'center',
            fontSize: 10,
            color: h.colors.faint,
            marginTop: 10
          },
          children: ["\u7248\u672c ", y.version, " \xb7 \u66f4\u65b0\u4e8e ", y.updatedAt ? (0, c.dateOnly)(y.updatedAt) : '\u5c1a\u672a\u586b\u5199']
        })]
      })]
    })
  }
}, 773, [12, 101, 109, 188, 791, 792, 796, 798, 789, 6]);