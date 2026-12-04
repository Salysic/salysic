__d(function(g, r, _i, _a, m, _e, _d) {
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
      return h
    }
  });
  var t = r(_d[0]),
    o = e(r(_d[1])),
    s = e(r(_d[2])),
    l = e(r(_d[3])),
    n = e(r(_d[4])),
    i = r(_d[5]),
    a = r(_d[6]),
    c = r(_d[7]),
    d = r(_d[8]),
    f = r(_d[9]),
    u = r(_d[10]);

  function h() {
    const [e, s] = (0, t.useState)([]), [h, x] = (0, t.useState)({}), [y, j] = (0, t.useState)(null), [b, S] = (0, t.useState)([]), [z, C] = (0, t.useState)(!0), [k, w] = (0, t.useState)(!1), T = async () => {
      const [e, t] = await Promise.all([(0, c.api)('/quiz/questions?limit=10').catch(() => ({
        items: []
      })), (0, c.api)('/quiz/attempts/mine').catch(() => ({
        items: []
      }))]);
      s(e.items || []), S(t.items || []), C(!1)
    };
    (0, t.useEffect)(() => {
      T()
    }, []);
    const B = async () => {
      j(null), x({}), C(!0), await T()
    };
    if (z) return (0, u.jsxs)(a.Screen, {
      children: [(0, u.jsx)(a.TopBar, {
        title: "\u6025\u6551\u77e5\u8bc6\u8003\u6838"
      }), (0, u.jsx)(a.Loading, {})]
    });
    if (y) return (0, u.jsxs)(a.Screen, {
      children: [(0, u.jsx)(a.TopBar, {
        title: "\u8003\u6838\u7ed3\u679c",
        subtitle: `${y.score} / ${y.total} \u9898\u6b63\u786e`
      }), (0, u.jsxs)(n.default, {
        style: [p.resultHead, {
          backgroundColor: y.passed ? f.colors.greenSoft : f.colors.primarySoft
        }],
        children: [(0, u.jsx)(n.default, {
          style: [p.resultIcon, {
            backgroundColor: y.passed ? f.colors.green : f.colors.primary
          }],
          children: (0, u.jsx)(i.Ionicons, {
            name: y.passed ? 'trophy' : 'refresh',
            size: 30,
            color: "#fff"
          })
        }), (0, u.jsx)(l.default, {
          style: {
            fontSize: 42,
            fontWeight: '900',
            color: y.passed ? f.colors.green : f.colors.primary,
            marginTop: 8
          },
          children: Math.round(y.score / Math.max(1, y.total) * 100)
        }), (0, u.jsx)(l.default, {
          style: {
            fontSize: 13,
            fontWeight: '800',
            color: y.passed ? f.colors.green : f.colors.primary
          },
          children: y.passed ? '\u606d\u559c\u901a\u8fc7\u8003\u6838' : '\u672a\u8fbe\u5408\u683c\u7ebf\uff0c\u7ee7\u7eed\u52a0\u6cb9'
        }), (0, u.jsxs)(l.default, {
          style: {
            fontSize: 11,
            color: f.colors.sub,
            marginTop: 5
          },
          children: ["\u5408\u683c\u7ebf 80 \u5206 \xb7 \u5171 ", y.total, " \u9898"]
        })]
      }), y.detail?.map((e, t) => (0, u.jsxs)(a.Card, {
        style: {
          marginBottom: 9
        },
        children: [(0, u.jsxs)(n.default, {
          style: {
            flexDirection: 'row',
            gap: 7
          },
          children: [(0, u.jsx)(i.Ionicons, {
            name: e.correct ? 'checkmark-circle' : 'close-circle',
            size: 17,
            color: e.correct ? f.colors.green : f.colors.primary
          }), (0, u.jsxs)(l.default, {
            style: {
              flex: 1,
              fontSize: 13,
              fontWeight: '700',
              lineHeight: 20
            },
            children: [t + 1, ". ", e.question]
          })]
        }), (0, u.jsxs)(l.default, {
          style: {
            fontSize: 11.5,
            color: f.colors.faint,
            marginTop: 7,
            marginLeft: 24
          },
          children: ["\u6b63\u786e\u7b54\u6848\uff1a", e.options[e.answer], " ", e.correct ? '' : `\xb7 \u4f60\u9009\u62e9\uff1a${e.options[e.chosen]}`]
        }), !!e.explanation && (0, u.jsx)(l.default, {
          style: {
            fontSize: 11.5,
            color: f.colors.sub,
            lineHeight: 18,
            marginTop: 6,
            marginLeft: 24
          },
          children: e.explanation
        })]
      }, e.questionId)), (0, u.jsx)(a.Btn, {
        label: "\u518d\u8003\u4e00\u6b21",
        onPress: B,
        style: {
          marginTop: 12
        }
      })]
    });
    const I = Object.keys(h).length;
    return (0, u.jsxs)(a.Screen, {
      children: [(0, u.jsx)(a.TopBar, {
        title: "\u6025\u6551\u77e5\u8bc6\u8003\u6838",
        subtitle: `\u968f\u673a ${e.length} \u9898 \xb7 80 \u5206\u5408\u683c`
      }), (0, u.jsx)(n.default, {
        style: p.progressTrack,
        children: (0, u.jsx)(n.default, {
          style: [p.progressFill, {
            width: I / Math.max(1, e.length) * 100 + "%"
          }]
        })
      }), e.map((t, s) => (0, u.jsxs)(a.Card, {
        style: {
          marginBottom: 10
        },
        children: [(0, u.jsxs)(n.default, {
          style: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7
          },
          children: [(0, u.jsx)(a.Badge, {
            text: t.category,
            tone: "teal"
          }), (0, u.jsxs)(l.default, {
            style: {
              fontSize: 10,
              color: f.colors.faint
            },
            children: ["\u7b2c ", s + 1, " / ", e.length, " \u9898"]
          })]
        }), (0, u.jsx)(l.default, {
          style: {
            fontSize: 14,
            fontWeight: '800',
            lineHeight: 21,
            marginTop: 9
          },
          children: t.question
        }), t.options.map((e, s) => {
          const i = h[t.id] === s;
          return (0, u.jsxs)(o.default, {
            onPress: () => x({
              ...h,
              [t.id]: s
            }),
            style: [p.option, i && {
              borderColor: f.colors.primary,
              backgroundColor: f.colors.primarySoft
            }],
            children: [(0, u.jsx)(n.default, {
              style: [p.key, i && {
                backgroundColor: f.colors.primary,
                borderColor: f.colors.primary
              }],
              children: (0, u.jsx)(l.default, {
                style: {
                  fontSize: 10,
                  fontWeight: '900',
                  color: i ? '#fff' : f.colors.sub
                },
                children: String.fromCharCode(65 + s)
              })
            }), (0, u.jsx)(l.default, {
              style: {
                flex: 1,
                fontSize: 12.5,
                lineHeight: 19
              },
              children: e
            })]
          }, s)
        })]
      }, t.id)), (0, u.jsx)(a.Btn, {
        label: I < e.length ? `\u8fd8\u6709 ${e.length-I} \u9898\u672a\u4f5c\u7b54` : '\u63d0\u4ea4\u7b54\u5377',
        onPress: async () => {
          if (!(Object.keys(h).length < e.length)) {
            w(!0);
            try {
              const t = await (0, c.api)('/quiz/attempts', {
                method: 'POST',
                body: {
                  answers: e.map(e => ({
                    questionId: e.id,
                    index: h[e.id]
                  }))
                }
              });
              j(t), S(e => [{
                id: `local-${Date.now()}`,
                score: t.score,
                total: t.total,
                passed: t.passed,
                createdAt: (new Date).toISOString()
              }, ...e]), await T()
            } finally {
              w(!1)
            }
          }
        },
        disabled: I < e.length,
        loading: k
      }), b.length > 0 && (0, u.jsxs)(u.Fragment, {
        children: [(0, u.jsx)(l.default, {
          style: {
            fontSize: 14,
            fontWeight: '900',
            marginTop: 22,
            marginBottom: 8
          },
          children: "\u5386\u53f2\u6210\u7ee9"
        }), b.slice(0, 5).map(e => (0, u.jsxs)(n.default, {
          style: p.attempt,
          children: [(0, u.jsx)(i.Ionicons, {
            name: e.passed ? 'checkmark-circle' : 'close-circle',
            size: 16,
            color: e.passed ? f.colors.green : f.colors.faint
          }), (0, u.jsxs)(l.default, {
            style: {
              flex: 1,
              fontSize: 12,
              color: f.colors.sub
            },
            children: [Math.round(e.score / Math.max(1, e.total) * 100), " \u5206 \xb7 ", e.score, "/", e.total, " \u9898"]
          }), (0, u.jsx)(l.default, {
            style: {
              fontSize: 10,
              color: f.colors.faint
            },
            children: (0, d.relTime)(e.createdAt)
          })]
        }, e.id))]
      })]
    })
  }
  const p = s.default.create({
    resultHead: {
      borderRadius: 20,
      padding: 22,
      alignItems: 'center',
      marginBottom: 14
    },
    resultIcon: {
      width: 62,
      height: 62,
      borderRadius: 31,
      alignItems: 'center',
      justifyContent: 'center'
    },
    progressTrack: {
      height: 5,
      borderRadius: 3,
      backgroundColor: '#E9EBEE',
      marginBottom: 14,
      overflow: 'hidden'
    },
    progressFill: {
      height: 5,
      borderRadius: 3,
      backgroundColor: f.colors.primary
    },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderWidth: 1,
      borderColor: f.colors.line,
      borderRadius: 11,
      padding: 10,
      marginTop: 8
    },
    key: {
      width: 22,
      height: 22,
      borderRadius: 7,
      borderWidth: 1,
      borderColor: f.colors.lineStrong,
      alignItems: 'center',
      justifyContent: 'center'
    },
    attempt: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: f.colors.line
    }
  })
}, 779, [12, 245, 28, 188, 109, 791, 792, 796, 798, 789, 6]);