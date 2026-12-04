__d(function(g, r, i, _a, m, _e, _d) {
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
      return u
    }
  });
  var t = r(_d[0]),
    n = e(r(_d[1])),
    l = e(r(_d[2])),
    o = r(_d[3]),
    s = r(_d[4]),
    c = r(_d[5]),
    a = r(_d[6]),
    d = r(_d[7]);

  function u() {
    const [e, u] = (0, t.useState)([]), [f, x] = (0, t.useState)(!0);
    return (0, t.useEffect)(() => {
      (0, s.api)('/announcements').then(e => u(e.items || [])).finally(() => x(!1))
    }, []), (0, d.jsxs)(o.Screen, {
      children: [(0, d.jsx)(o.TopBar, {
        title: "\u793e\u533a\u516c\u544a",
        subtitle: "\u8f96\u533a\u901a\u77e5\u4e0e\u6025\u6551\u52a8\u6001"
      }), f ? (0, d.jsx)(o.Loading, {}) : 0 === e.length ? (0, d.jsx)(o.Empty, {
        icon: "megaphone-outline",
        title: "\u6682\u65e0\u516c\u544a",
        desc: "\u8f96\u533a\u53d1\u5e03\u516c\u544a\u540e\u4f1a\u663e\u793a\u5728\u8fd9\u91cc"
      }) : e.map(e => (0, d.jsxs)(o.Card, {
        style: {
          marginBottom: 10
        },
        children: [(0, d.jsxs)(l.default, {
          style: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7
          },
          children: [e.pinned && (0, d.jsx)(o.Badge, {
            text: "\u7f6e\u9876",
            tone: "red"
          }), (0, d.jsx)(o.AppText, {
            style: {
              flex: 1,
              fontSize: 14.5,
              fontWeight: '900'
            },
            children: e.title
          }), (0, d.jsx)(n.default, {
            style: {
              fontSize: 9.5,
              color: a.colors.faint
            },
            children: (0, c.relTime)(e.createdAt)
          })]
        }), (0, d.jsx)(o.AppText, {
          style: {
            fontSize: 12.5,
            color: a.colors.sub,
            lineHeight: 21,
            marginTop: 9
          },
          children: e.body
        })]
      }, e.id))]
    })
  }
}, 769, [12, 188, 109, 792, 796, 798, 789, 6]);