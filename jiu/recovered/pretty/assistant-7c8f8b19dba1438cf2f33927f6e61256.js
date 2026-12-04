__d(function(g, r, _i, a, _m, _e, d) {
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
  var t = r(d[0]),
    o = e(r(d[1]));
  r(d[2]);
  var l = e(r(d[3])),
    s = e(r(d[4])),
    i = e(r(d[5])),
    n = e(r(d[6])),
    c = e(r(d[7])),
    u = e(r(d[8])),
    f = r(d[9]),
    p = r(d[10]),
    y = r(d[11]),
    x = r(d[12]),
    h = r(d[13]),
    m = r(d[14]),
    b = r(d[15]);
  const j = ['\u6709\u4eba\u5012\u5730\u6ca1\u6709\u547c\u5438', '\u5403\u4e1c\u897f\u564e\u4f4f\u4e86\u600e\u4e48\u529e', '\u624b\u81c2\u5927\u91cf\u51fa\u8840', '\u8001\u4eba\u7a81\u7136\u8bf4\u8bdd\u542b\u7cca'];

  function w() {
    const e = (0, p.useRouter)(),
      {
        q: i
      } = (0, p.useLocalSearchParams)(),
      [w, k] = (0, t.useState)([{
        role: 'bot',
        reply: {
          title: '\u6025\u6551\u52a9\u624b',
          category: '\u968f\u65f6\u5f85\u547d',
          severity: 'info',
          summary: '\u6211\u662f\u667a\u62a4\u65b9\u821f\u6025\u6551\u52a9\u624b\uff0c\u53ef\u4ee5\u4e3a\u60a8\u63d0\u4f9b\u5206\u6b65\u6025\u6551\u6307\u5bfc\u3002\u8bf7\u63cf\u8ff0\u73b0\u573a\u60c5\u51b5\uff0c\u60c5\u51b5\u5371\u6025\u8bf7\u7acb\u5373\u62e8\u6253 120\u3002',
          steps: [],
          warning: '',
          suggestions: [],
          source: 'local',
          aiEnabled: !1
        }
      }]),
      [z, R] = (0, t.useState)(''),
      [I, C] = (0, t.useState)(!1),
      [T, B] = (0, t.useState)(!1),
      D = (0, t.useRef)(null),
      v = (0, t.useRef)(!1);
    (0, t.useEffect)(() => {
      (0, h.api)('/assistant/status').then(e => B(!!e.enabled)).catch(() => {})
    }, []), (0, t.useEffect)(() => {
      i && !v.current && (v.current = !0, A(String(i)))
    }, [i]);
    const H = () => setTimeout(() => D.current?.scrollToEnd({
        animated: !0
      }), 80),
      A = async e => {
        const t = String(e || '').trim();
        if (!t || I) return;
        R('');
        const o = w.filter(e => 'user' === e.role ? e.text : e.reply).map(e => ({
          role: 'user' === e.role ? 'user' : 'assistant',
          text: 'user' === e.role ? e.text : `${e.reply?.title}\u3002${e.reply?.summary}`
        }));
        k(e => [...e, {
          role: 'user',
          text: t
        }]), C(!0), H();
        try {
          const e = await (0, h.api)('/assistant/ask', {
            method: 'POST',
            body: {
              question: t,
              history: o
            }
          });
          k(t => [...t, {
            role: 'bot',
            reply: e
          }]), B(!!e.aiEnabled)
        } catch (e) {
          k(t => [...t, {
            role: 'bot',
            reply: {
              title: '\u6682\u65f6\u65e0\u6cd5\u56de\u7b54',
              category: '\u7f51\u7edc\u5f02\u5e38',
              severity: 'warning',
              summary: e?.message || '\u8bf7\u7a0d\u540e\u91cd\u8bd5\uff0c\u7d27\u6025\u60c5\u51b5\u8bf7\u7acb\u5373\u62e8\u6253 120\u3002',
              steps: [],
              warning: '',
              suggestions: [],
              source: 'local',
              aiEnabled: !1
            }
          }])
        } finally {
          C(!1), H()
        }
      };
    return (0, b.jsxs)(y.SafeAreaView, {
      style: {
        flex: 1,
        backgroundColor: m.colors.bg
      },
      edges: ['top', 'bottom'],
      children: [(0, b.jsx)(x.TopBar, {
        title: "\u6025\u6551\u52a9\u624b",
        subtitle: T ? 'AI \u5b9e\u65f6\u6307\u5bfc \xb7 DeepSeek' : '\u672c\u5730\u6025\u6551\u77e5\u8bc6\u5e93 \xb7 \u5373\u65f6\u54cd\u5e94',
        right: (0, b.jsx)(x.Badge, {
          text: T ? 'AI \u5728\u7ebf' : '\u672c\u5730\u77e5\u8bc6',
          tone: T ? 'teal' : 'gray'
        })
      }), (0, b.jsxs)(o.default, {
        style: {
          flex: 1
        },
        behavior: void 0,
        children: [(0, b.jsxs)(s.default, {
          ref: D,
          style: {
            flex: 1
          },
          contentContainerStyle: {
            padding: 16,
            paddingBottom: 12
          },
          showsVerticalScrollIndicator: !1,
          children: [w.map((e, t) => 'user' === e.role ? (0, b.jsx)(u.default, {
            style: S.userRow,
            children: (0, b.jsx)(u.default, {
              style: S.userBubble,
              children: (0, b.jsx)(n.default, {
                style: {
                  color: '#fff',
                  fontSize: 13.5,
                  lineHeight: 21
                },
                children: e.text
              })
            })
          }, t) : (0, b.jsxs)(u.default, {
            style: S.botRow,
            children: [(0, b.jsx)(u.default, {
              style: S.botAvatar,
              children: (0, b.jsx)(f.Ionicons, {
                name: "sparkles",
                size: 16,
                color: "#fff"
              })
            }), (0, b.jsxs)(u.default, {
              style: S.botBubble,
              children: [(0, b.jsxs)(u.default, {
                style: {
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 7,
                  flexWrap: 'wrap'
                },
                children: [(0, b.jsx)(n.default, {
                  style: {
                    fontSize: 15,
                    fontWeight: '900',
                    flexShrink: 1
                  },
                  children: e.reply?.title
                }), !!e.reply?.category && (0, b.jsx)(x.Badge, {
                  text: e.reply.category,
                  tone: 'critical' === e.reply.severity ? 'red' : 'warning' === e.reply.severity ? 'amber' : 'teal'
                })]
              }), (0, b.jsx)(n.default, {
                style: {
                  fontSize: 12.5,
                  color: m.colors.sub,
                  lineHeight: 20,
                  marginTop: 7
                },
                children: e.reply?.summary
              }), !!e.reply?.steps?.length && (0, b.jsx)(u.default, {
                style: {
                  marginTop: 11
                },
                children: e.reply.steps.map((e, t) => (0, b.jsxs)(u.default, {
                  style: S.stepRow,
                  children: [(0, b.jsx)(u.default, {
                    style: S.stepNum,
                    children: (0, b.jsx)(n.default, {
                      style: {
                        fontSize: 10,
                        color: m.colors.primary,
                        fontWeight: '900'
                      },
                      children: t + 1
                    })
                  }), (0, b.jsx)(n.default, {
                    style: {
                      flex: 1,
                      fontSize: 12.5,
                      lineHeight: 20,
                      color: m.colors.ink
                    },
                    children: e
                  })]
                }, t))
              }), !!e.reply?.warning && (0, b.jsxs)(u.default, {
                style: S.warn,
                children: [(0, b.jsx)(f.Ionicons, {
                  name: "warning",
                  size: 14,
                  color: m.colors.amber
                }), (0, b.jsx)(n.default, {
                  style: {
                    flex: 1,
                    fontSize: 11,
                    color: '#92500A',
                    lineHeight: 17
                  },
                  children: e.reply.warning
                })]
              }), !!e.reply?.suggestions?.length && (0, b.jsx)(u.default, {
                style: {
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: 6,
                  marginTop: 11
                },
                children: e.reply.suggestions.map(e => (0, b.jsx)(l.default, {
                  onPress: () => A(e.title),
                  style: S.sugg,
                  children: (0, b.jsxs)(n.default, {
                    style: {
                      fontSize: 10.5,
                      color: m.colors.primary,
                      fontWeight: '700'
                    },
                    children: [e.icon, " ", e.title]
                  })
                }, e.id))
              }), (0, b.jsxs)(u.default, {
                style: {
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  marginTop: 10
                },
                children: [(0, b.jsx)(f.Ionicons, {
                  name: "shield-checkmark",
                  size: 11,
                  color: m.colors.faint
                }), (0, b.jsxs)(n.default, {
                  style: {
                    fontSize: 9,
                    color: m.colors.faint
                  },
                  children: ['ai' === e.reply?.source ? 'AI \u751f\u6210 \xb7 \u4ec5\u4f9b\u53c2\u8003' : '\u672c\u5730\u77e5\u8bc6\u5e93 \xb7 \u4ec5\u4f9b\u53c2\u8003', " \xb7 \u7d27\u6025\u60c5\u51b5\u8bf7\u62e8\u6253 120"]
                })]
              })]
            })]
          }, t)), I && (0, b.jsxs)(u.default, {
            style: S.botRow,
            children: [(0, b.jsx)(u.default, {
              style: S.botAvatar,
              children: (0, b.jsx)(f.Ionicons, {
                name: "sparkles",
                size: 16,
                color: "#fff"
              })
            }), (0, b.jsxs)(u.default, {
              style: [S.botBubble, {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8
              }],
              children: [(0, b.jsx)(u.default, {
                style: S.typingDot
              }), (0, b.jsx)(u.default, {
                style: S.typingDot
              }), (0, b.jsx)(u.default, {
                style: S.typingDot
              }), (0, b.jsx)(n.default, {
                style: {
                  fontSize: 11,
                  color: m.colors.faint,
                  marginLeft: 4
                },
                children: "\u6b63\u5728\u5206\u6790"
              })]
            })]
          }), w.length <= 1 && (0, b.jsxs)(u.default, {
            style: {
              marginTop: 18,
              marginLeft: 44
            },
            children: [(0, b.jsx)(n.default, {
              style: {
                fontSize: 11,
                color: m.colors.faint,
                marginBottom: 8
              },
              children: "\u5e38\u89c1\u95ee\u9898"
            }), (0, b.jsx)(u.default, {
              style: {
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: 7
              },
              children: j.map(e => (0, b.jsx)(l.default, {
                onPress: () => A(e),
                style: S.quick,
                children: (0, b.jsx)(n.default, {
                  style: {
                    fontSize: 11.5,
                    color: m.colors.ink
                  },
                  children: e
                })
              }, e))
            }), (0, b.jsxs)(l.default, {
              onPress: () => e.push('/simulations'),
              style: S.simLink,
              children: [(0, b.jsx)(f.Ionicons, {
                name: "game-controller",
                size: 16,
                color: m.colors.teal
              }), (0, b.jsx)(n.default, {
                style: {
                  fontSize: 12,
                  color: m.colors.tealDark,
                  fontWeight: '800',
                  flex: 1
                },
                children: "\u8fdb\u5165\u60c5\u666f\u6f14\u7ec3\uff0c\u7ec3\u4e60\u73b0\u573a\u51b3\u7b56"
              }), (0, b.jsx)(f.Ionicons, {
                name: "chevron-forward",
                size: 15,
                color: m.colors.teal
              })]
            })]
          })]
        }), (0, b.jsxs)(u.default, {
          style: S.inputBar,
          children: [(0, b.jsx)(c.default, {
            value: z,
            onChangeText: R,
            placeholder: "\u63cf\u8ff0\u75c7\u72b6\u6216\u73b0\u573a\u60c5\u51b5\u2026",
            placeholderTextColor: m.colors.faint,
            style: S.input,
            multiline: !0,
            onSubmitEditing: () => A(z),
            returnKeyType: "send"
          }), (0, b.jsx)(l.default, {
            onPress: () => A(z),
            disabled: I || !z.trim(),
            style: [S.send, {
              opacity: I || !z.trim() ? .4 : 1
            }],
            children: (0, b.jsx)(f.Ionicons, {
              name: "arrow-up",
              size: 19,
              color: "#fff"
            })
          })]
        }), (0, b.jsx)(n.default, {
          style: {
            textAlign: 'center',
            fontSize: 9,
            color: m.colors.faint,
            paddingBottom: 6
          },
          children: "AI \u5efa\u8bae\u4e0d\u80fd\u66ff\u4ee3\u4e13\u4e1a\u533b\u7597\u6551\u6cbb \xb7 \u7d27\u6025\u60c5\u51b5\u8bf7\u62e8\u6253 120"
        })]
      })]
    })
  }
  const S = i.default.create({
    userRow: {
      alignItems: 'flex-end',
      marginBottom: 14
    },
    userBubble: {
      backgroundColor: m.colors.primary,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 16,
      borderBottomRightRadius: 5,
      maxWidth: '82%'
    },
    botRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 16,
      alignItems: 'flex-start'
    },
    botAvatar: {
      width: 32,
      height: 32,
      borderRadius: 11,
      backgroundColor: m.colors.teal,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2
    },
    botBubble: {
      flex: 1,
      backgroundColor: '#fff',
      borderRadius: 16,
      borderTopLeftRadius: 5,
      padding: 13,
      ...m.shadow.card
    },
    stepRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 8
    },
    stepNum: {
      width: 19,
      height: 19,
      borderRadius: 7,
      backgroundColor: m.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2
    },
    warn: {
      flexDirection: 'row',
      gap: 6,
      backgroundColor: m.colors.amberSoft,
      borderRadius: 9,
      padding: 9,
      marginTop: 10
    },
    sugg: {
      backgroundColor: m.colors.primarySoft,
      borderRadius: 8,
      paddingHorizontal: 9,
      paddingVertical: 6
    },
    typingDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: m.colors.faint
    },
    quick: {
      backgroundColor: '#fff',
      borderRadius: 10,
      paddingHorizontal: 11,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: m.colors.line
    },
    simLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: m.colors.tealSoft,
      borderRadius: 12,
      padding: 11,
      marginTop: 12
    },
    inputBar: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 8,
      paddingHorizontal: 14,
      paddingTop: 8,
      paddingBottom: 6,
      backgroundColor: '#fff',
      borderTopWidth: 1,
      borderTopColor: m.colors.line
    },
    input: {
      flex: 1,
      minHeight: 42,
      maxHeight: 100,
      backgroundColor: '#F5F6F8',
      borderRadius: 13,
      paddingHorizontal: 13,
      paddingTop: 11,
      paddingBottom: 10,
      fontSize: 13.5,
      color: m.colors.ink
    },
    send: {
      width: 42,
      height: 42,
      borderRadius: 13,
      backgroundColor: m.colors.primary,
      alignItems: 'center',
      justifyContent: 'center'
    }
  })
}, 770, [12, 237, 104, 245, 133, 28, 188, 255, 109, 791, 788, 271, 792, 796, 789, 6]);