__d(function(g, r, i, a, m, e, d) {
  "use strict";
  Object.defineProperty(e, '__esModule', {
    value: !0
  }), Object.defineProperty(e, "default", {
    enumerable: !0,
    get: function() {
      return u
    }
  }), r(d[0]);
  var t = r(d[1]),
    n = r(d[2]),
    o = r(d[3]),
    s = r(d[4]),
    c = r(d[5]),
    l = r(d[6]);

  function u() {
    return (0, l.jsx)(o.SafeAreaProvider, {
      children: (0, l.jsxs)(s.AuthProvider, {
        children: [(0, l.jsx)(n.StatusBar, {
          style: "dark"
        }), (0, l.jsxs)(t.Stack, {
          screenOptions: {
            headerShown: !1,
            contentStyle: {
              backgroundColor: c.colors.bg
            },
            animation: 'slide_from_right'
          },
          children: [(0, l.jsx)(t.Stack.Screen, {
            name: "(tabs)"
          }), (0, l.jsx)(t.Stack.Screen, {
            name: "sos",
            options: {
              presentation: 'modal',
              animation: 'slide_from_bottom'
            }
          })]
        })]
      })
    })
  }
}, 767, [12, 788, 551, 271, 795, 789, 6]);