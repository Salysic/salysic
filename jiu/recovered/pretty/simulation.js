__d(function(g, r, _i, a, m, _e, _d) {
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
      return b
    }
  });
  var o = r(_d[0]),
    t = e(r(_d[1])),
    l = e(r(_d[2])),
    i = e(r(_d[3])),
    s = e(r(_d[4])),
    n = e(r(_d[5])),
    c = r(_d[6]),
    d = r(_d[7]),
    f = r(_d[8]),
    u = r(_d[9]),
    h = r(_d[10]),
    y = r(_d[11]),
    x = r(_d[12]);

  function b() {
    const {
      id: e
    } = (0, f.useLocalSearchParams)(), i = (0, f.useRouter)(), [b, p] = (0, o.useState)(null), [S, T] = (0, o.useState)(''), [k, z] = (0, o.useState)(null), [C, w] = (0, o.useState)(!1), [I, v] = (0, o.useState)(!1);
    (0, o.useEffect)(() => {
      (0, h.api)(`/assistant/simulations/${e}`).then(p).catch(() => {})
    }, [e]);
    const B = async () => {
      v(!0);
      try {
        const o = await (0, h.api)(`/assistant/simulations/${e}/start`, {
          method: 'POST'
        });
        T(o.runId), z(o.turn)
      } finally {
        v(!1)
      }
    }, R = async o => {
      if (!C && S) {
        w(!0);
        try {
          const t = await (0, h.api)(`/assistant/simulations/${e}/turn`, {
            method: 'POST',
            body: {
              runId: S,
              action: o
            }
          });
          z(t.turn), t.turn.done && T('')
        } catch (e) {
          z(o => o ? {
            ...o,
            feedback: {
              verdict: 'risky',
              text: e?.message || '\u64cd\u4f5c\u5931\u8d25'
            }
          } : o)
        } finally {
          w(!1)
        }
      }
    };
    return (0, x.jsxs)(u.Screen, {
      children: [(0, x.jsx)(u.TopBar, {
        title: b?.title || '\u60c5\u666f\u6f14\u7ec3',
        subtitle: b ? `${b.difficulty} \xb7 \u7ea6 ${b.minutes} \u5206\u949f` : ''
      }), k ? (0, x.jsxs)(x.Fragment, {
        children: [(0, x.jsxs)(n.default, {
          style: j.progressRow,
          children: [(0, x.jsxs)(s.default, {
            style: {
              fontSize: 11.5,
              color: y.colors.sub,
              fontWeight: '700'
            },
            children: ["\u60c5\u666f ", k.done ? '\u5df2\u5b8c\u6210' : `\u7b2c ${(k.step??0)+1} \u6b65`]
          }), k.done && (0, x.jsx)(u.Badge, {
            text: `\u5f97\u5206 ${k.score??0}`,
            tone: (k.score || 0) >= 80 ? 'green' : (k.score || 0) >= 50 ? 'amber' : 'red'
          })]
        }), (0, x.jsxs)(u.Card, {
          style: {
            marginTop: 10
          },
          children: [(0, x.jsxs)(n.default, {
            style: {
              flexDirection: 'row',
              gap: 9
            },
            children: [(0, x.jsx)(n.default, {
              style: j.scenarioIcon,
              children: (0, x.jsx)(c.Ionicons, {
                name: k.done ? 'flag' : 'alert-circle',
                size: 20,
                color: k.done ? y.colors.green : y.colors.primary
              })
            }), (0, x.jsx)(s.default, {
              style: {
                flex: 1,
                fontSize: 14.5,
                fontWeight: '800',
                lineHeight: 23
              },
              children: k.situation
            })]
          }), !!k.feedback && (0, x.jsxs)(n.default, {
            style: [j.feedback, 'good' === k.feedback.verdict ? j.fbGood : 'partial' === k.feedback.verdict ? j.fbPartial : j.fbRisky],
            children: [(0, x.jsxs)(n.default, {
              style: {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                marginBottom: 4
              },
              children: [(0, x.jsx)(c.Ionicons, {
                name: 'good' === k.feedback.verdict ? 'checkmark-circle' : 'partial' === k.feedback.verdict ? 'alert-circle' : 'close-circle',
                size: 14,
                color: 'good' === k.feedback.verdict ? y.colors.green : 'partial' === k.feedback.verdict ? y.colors.amber : y.colors.primary
              }), (0, x.jsx)(s.default, {
                style: {
                  fontSize: 11,
                  fontWeight: '800',
                  color: 'good' === k.feedback.verdict ? y.colors.green : 'partial' === k.feedback.verdict ? y.colors.amber : y.colors.primary
                },
                children: 'good' === k.feedback.verdict ? '\u5904\u7f6e\u6b63\u786e' : 'partial' === k.feedback.verdict ? '\u90e8\u5206\u6b63\u786e' : '\u9700\u8981\u6539\u8fdb'
              })]
            }), (0, x.jsx)(s.default, {
              style: {
                fontSize: 12,
                color: y.colors.sub,
                lineHeight: 19
              },
              children: k.feedback.text
            })]
          }), k.done ? (0, x.jsxs)(n.default, {
            style: {
              marginTop: 14
            },
            children: [(0, x.jsxs)(n.default, {
              style: j.scoreBox,
              children: [(0, x.jsx)(s.default, {
                style: {
                  fontSize: 40,
                  fontWeight: '900',
                  color: y.colors.primary
                },
                children: k.score ?? 0
              }), (0, x.jsx)(s.default, {
                style: {
                  fontSize: 11,
                  color: y.colors.sub,
                  marginTop: 2
                },
                children: "\u7efc\u5408\u5f97\u5206"
              })]
            }), !!k.debrief && (0, x.jsxs)(n.default, {
              style: {
                marginTop: 12
              },
              children: [(0, x.jsx)(s.default, {
                style: {
                  fontSize: 12.5,
                  fontWeight: '900',
                  marginBottom: 6
                },
                children: "\u590d\u76d8\u5efa\u8bae"
              }), (0, x.jsx)(s.default, {
                style: {
                  fontSize: 12,
                  color: y.colors.sub,
                  lineHeight: 20
                },
                children: k.debrief
              })]
            }), (0, x.jsx)(u.Btn, {
              label: "\u518d\u7ec3\u4e00\u6b21",
              onPress: async () => {
                z(null), await B()
              },
              style: {
                marginTop: 14
              }
            }), (0, x.jsx)(u.Btn, {
              label: "\u8fd4\u56de",
              variant: "ghost",
              onPress: () => i.back(),
              style: {
                marginTop: 9
              }
            })]
          }) : (0, x.jsxs)(n.default, {
            style: {
              marginTop: 14
            },
            children: [(0, x.jsx)(s.default, {
              style: {
                fontSize: 11.5,
                color: y.colors.faint,
                marginBottom: 8
              },
              children: "\u4f60\u4f1a\u600e\u4e48\u505a\uff1f"
            }), k.options.map((e, o) => (0, x.jsxs)(l.default, {
              onPress: () => R(e),
              disabled: C,
              style: ({
                pressed: e
              }) => [j.option, e && {
                backgroundColor: y.colors.primarySoft,
                borderColor: y.colors.primary
              }],
              children: [(0, x.jsx)(n.default, {
                style: j.optionKey,
                children: (0, x.jsx)(s.default, {
                  style: {
                    fontSize: 10.5,
                    fontWeight: '900',
                    color: y.colors.primary
                  },
                  children: String.fromCharCode(65 + o)
                })
              }), (0, x.jsx)(s.default, {
                style: {
                  flex: 1,
                  fontSize: 12.5,
                  lineHeight: 19,
                  color: y.colors.ink
                },
                children: e
              }), C && (0, x.jsx)(t.default, {
                size: "small",
                color: y.colors.primary
              })]
            }, o))]
          })]
        })]
      }) : (0, x.jsxs)(x.Fragment, {
        children: [(0, x.jsxs)(d.LinearGradient, {
          colors: ['#149C98', '#0C6B68'],
          start: {
            x: 0,
            y: 0
          },
          end: {
            x: 1,
            y: 1
          },
          style: j.hero,
          children: [(0, x.jsx)(s.default, {
            style: {
              fontSize: 42
            },
            children: b?.icon || '\ud83d\udea8'
          }), (0, x.jsx)(s.default, {
            style: j.heroTitle,
            children: b?.title || '\u60c5\u666f\u6f14\u7ec3'
          }), (0, x.jsx)(s.default, {
            style: j.heroSummary,
            children: b?.summary || '\u51c6\u5907\u597d\u540e\u5f00\u59cb\u6f14\u7ec3\u3002'
          }), (0, x.jsxs)(n.default, {
            style: j.heroTags,
            children: [(0, x.jsxs)(n.default, {
              style: j.heroTag,
              children: [(0, x.jsx)(c.Ionicons, {
                name: "speedometer",
                size: 12,
                color: "#fff"
              }), (0, x.jsx)(s.default, {
                style: j.heroTagText,
                children: b?.difficulty || '\u57fa\u7840'
              })]
            }), (0, x.jsxs)(n.default, {
              style: j.heroTag,
              children: [(0, x.jsx)(c.Ionicons, {
                name: "time",
                size: 12,
                color: "#fff"
              }), (0, x.jsxs)(s.default, {
                style: j.heroTagText,
                children: [b?.minutes || 4, " \u5206\u949f"]
              })]
            }), (0, x.jsxs)(n.default, {
              style: j.heroTag,
              children: [(0, x.jsx)(c.Ionicons, {
                name: "git-branch",
                size: 12,
                color: "#fff"
              }), (0, x.jsx)(s.default, {
                style: j.heroTagText,
                children: "\u591a\u8f6e\u51b3\u7b56"
              })]
            })]
          })]
        }), (0, x.jsxs)(u.Card, {
          style: {
            marginTop: 14
          },
          children: [(0, x.jsx)(s.default, {
            style: {
              fontSize: 13.5,
              fontWeight: '900',
              marginBottom: 9
            },
            children: "\u6f14\u7ec3\u8bf4\u660e"
          }), ['\u9605\u8bfb\u6bcf\u4e2a\u573a\u666f\uff0c\u9009\u62e9\u60a8\u8ba4\u4e3a\u6700\u5408\u9002\u7684\u5904\u7f6e\u65b9\u5f0f', '\u7cfb\u7edf\u4f1a\u5373\u65f6\u7ed9\u51fa\u4e13\u4e1a\u53cd\u9988\uff0c\u5e76\u7d2f\u8ba1\u573a\u666f\u8bc4\u5206', '\u5b8c\u6210\u540e\u67e5\u770b\u590d\u76d8\u5efa\u8bae\uff0c\u53ef\u53cd\u590d\u7ec3\u4e60'].map((e, o) => (0, x.jsxs)(n.default, {
            style: {
              flexDirection: 'row',
              gap: 8,
              marginBottom: 7
            },
            children: [(0, x.jsx)(n.default, {
              style: j.num,
              children: (0, x.jsx)(s.default, {
                style: {
                  fontSize: 9.5,
                  color: y.colors.teal,
                  fontWeight: '900'
                },
                children: o + 1
              })
            }), (0, x.jsx)(s.default, {
              style: {
                flex: 1,
                fontSize: 12,
                color: y.colors.sub,
                lineHeight: 19
              },
              children: e
            })]
          }, o))]
        }), (0, x.jsx)(u.Btn, {
          label: I ? '\u51c6\u5907\u4e2d\u2026' : '\u5f00\u59cb\u6f14\u7ec3',
          onPress: B,
          loading: I,
          style: {
            marginTop: 18
          }
        })]
      })]
    })
  }
  const j = i.default.create({
    hero: {
      borderRadius: 22,
      padding: 20,
      alignItems: 'center',
      overflow: 'hidden',
      ...y.shadow.float
    },
    heroTitle: {
      color: '#fff',
      fontSize: 22,
      fontWeight: '900',
      marginTop: 8
    },
    heroSummary: {
      color: 'rgba(255,255,255,0.8)',
      fontSize: 11.5,
      lineHeight: 18,
      textAlign: 'center',
      marginTop: 8
    },
    heroTags: {
      flexDirection: 'row',
      gap: 7,
      marginTop: 14
    },
    heroTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: 'rgba(255,255,255,0.16)',
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 5
    },
    heroTagText: {
      color: '#fff',
      fontSize: 9.5,
      fontWeight: '700'
    },
    num: {
      width: 19,
      height: 19,
      borderRadius: 7,
      backgroundColor: y.colors.tealSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 1
    },
    progressRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 2
    },
    scenarioIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: '#F7F8F9',
      alignItems: 'center',
      justifyContent: 'center'
    },
    feedback: {
      borderRadius: 11,
      padding: 11,
      marginTop: 12
    },
    fbGood: {
      backgroundColor: y.colors.greenSoft
    },
    fbPartial: {
      backgroundColor: y.colors.amberSoft
    },
    fbRisky: {
      backgroundColor: y.colors.primarySoft
    },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderWidth: 1,
      borderColor: y.colors.line,
      borderRadius: 12,
      padding: 11,
      marginBottom: 8
    },
    optionKey: {
      width: 23,
      height: 23,
      borderRadius: 8,
      backgroundColor: y.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center'
    },
    scoreBox: {
      alignItems: 'center',
      backgroundColor: '#FFF7F8',
      borderRadius: 16,
      paddingVertical: 16
    }
  })
}, 782, [12, 228, 245, 28, 188, 109, 791, 790, 788, 792, 796, 789, 6]);