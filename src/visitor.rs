// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT

use swc_core::ecma::ast::*;
use swc_core::ecma::visit::{Fold, FoldWith};

pub struct JsxVisitor;

impl JsxVisitor {
    pub fn new() -> Self {
        Self
    }

    fn transform_jsx_element(&mut self, el: JSXElement) -> Expr {
        let is_component = match &el.opening.name {
            JSXElementName::Ident(ident) => {
                let name = &ident.sym;
                let first_char = name.chars().next().unwrap_or('a');
                first_char.is_ascii_uppercase()
            }
            JSXElementName::JSXMemberExpr(_) => true,
            JSXElementName::JSXNamespacedName(_) => false,
        };

        // Build tag expression
        let tag_expr: Box<Expr> = match &el.opening.name {
            JSXElementName::Ident(ident) => {
                if is_component {
                    Box::new(Expr::Ident(ident.clone()))
                } else {
                    Box::new(Expr::Lit(Lit::Str(Str {
                        value: ident.sym.clone(),
                        span: ident.span,
                        raw: None,
                    })))
                }
            }
            JSXElementName::JSXMemberExpr(member) => Box::new(self.jsx_member_to_expr(member)),
            JSXElementName::JSXNamespacedName(_) => Box::new(Expr::Lit(Lit::Str(Str {
                value: "UnknownComponent".into(),
                span: el.span,
                raw: None,
            }))),
        };

        // Extract Props - separate regular props and spread props
        let mut regular_props: Vec<PropOrSpread> = Vec::new();

        for attr in &el.opening.attrs {
            match attr {
                JSXAttrOrSpread::JSXAttr(a) => {
                    if let JSXAttrName::Ident(ident) = &a.name {
                        let key_str = ident.sym.to_string();

                        let key = PropName::Str(Str {
                            value: key_str.into(),
                            span: a.span,
                            raw: None,
                        });

                        let val: Box<Expr> = match &a.value {
                            Some(JSXAttrValue::Lit(Lit::Str(s))) => {
                                Box::new(Expr::Lit(Lit::Str(s.clone())))
                            }
                            Some(JSXAttrValue::JSXExprContainer(c)) => {
                                if let JSXExpr::Expr(e) = &c.expr {
                                    e.clone()
                                } else {
                                    continue;
                                }
                            }
                            _ => Box::new(Expr::Lit(Lit::Bool(Bool {
                                value: true,
                                span: el.span,
                            }))),
                        };

                        regular_props.push(PropOrSpread::Prop(Box::new(Prop::KeyValue(
                            KeyValueProp { key, value: val },
                        ))));
                    }
                }
                JSXAttrOrSpread::SpreadElement(spread) => {
                    regular_props.push(PropOrSpread::Spread(spread.clone()));
                }
            }
        }

        let props_obj = Box::new(Expr::Object(ObjectLit {
            span: el.span,
            props: regular_props,
        }));

        // Extract Children
        let children: Vec<ExprOrSpread> = el
            .children
            .iter()
            .filter_map(|child| match child {
                JSXElementChild::JSXText(t) => {
                    let trimmed = if t.value.contains('\n') {
                        t.value.trim()
                    } else {
                        &t.value
                    };
                    if trimmed.is_empty() {
                        None
                    } else {
                        Some(ExprOrSpread {
                            spread: None,
                            expr: Box::new(Expr::Lit(Lit::Str(Str {
                                value: trimmed.into(),
                                span: t.span,
                                raw: None,
                            }))),
                        })
                    }
                }
                JSXElementChild::JSXExprContainer(c) => {
                    if let JSXExpr::Expr(e) = &c.expr {
                        Some(ExprOrSpread {
                            spread: None,
                            expr: e.clone(),
                        })
                    } else {
                        None
                    }
                }
                JSXElementChild::JSXSpreadChild(c) => Some(ExprOrSpread {
                    spread: Some(Default::default()),
                    expr: c.expr.clone(),
                }),
                JSXElementChild::JSXElement(inner) => {
                    // Recursively transform nested JSX elements
                    let transformed = self.transform_jsx_element((**inner).clone());
                    Some(ExprOrSpread {
                        spread: None,
                        expr: Box::new(transformed),
                    })
                }
                JSXElementChild::JSXFragment(inner) => {
                    // Transform nested JSX fragments
                    let transformed = self.transform_jsx_fragment(inner.clone());
                    Some(ExprOrSpread {
                        spread: None,
                        expr: Box::new(transformed),
                    })
                }
            })
            .collect();

        // A single calling convention preserves keys, ordered spreads and variadic children.
        Expr::Call(CallExpr {
            span: el.span,
            callee: Callee::Expr(Box::new(Expr::Ident(Ident::new("h".into(), el.span)))),
            args: [
                vec![
                    ExprOrSpread {
                        spread: None,
                        expr: tag_expr,
                    },
                    ExprOrSpread {
                        spread: None,
                        expr: props_obj,
                    },
                ],
                children,
            ]
            .concat(),
            type_args: None,
        })
    }

    fn jsx_member_to_expr(&self, member: &JSXMemberExpr) -> Expr {
        let prop = Ident::new(member.prop.sym.clone(), member.prop.span);
        let span = member.prop.span;
        match &member.obj {
            JSXObject::Ident(ident) => Expr::Member(MemberExpr {
                span,
                obj: Box::new(Expr::Ident(ident.clone())),
                prop: MemberProp::Ident(prop),
            }),
            JSXObject::JSXMemberExpr(inner) => {
                let inner_expr = self.jsx_member_to_expr(inner);
                Expr::Member(MemberExpr {
                    span,
                    obj: Box::new(inner_expr),
                    prop: MemberProp::Ident(prop),
                })
            }
        }
    }

    fn transform_jsx_fragment(&mut self, frag: JSXFragment) -> Expr {
        let children: Vec<ExprOrSpread> = frag
            .children
            .iter()
            .filter_map(|child| match child {
                JSXElementChild::JSXText(t) => {
                    let trimmed = if t.value.contains('\n') {
                        t.value.trim()
                    } else {
                        &t.value
                    };
                    if trimmed.is_empty() {
                        None
                    } else {
                        Some(ExprOrSpread {
                            spread: None,
                            expr: Box::new(Expr::Lit(Lit::Str(Str {
                                value: trimmed.into(),
                                span: t.span,
                                raw: None,
                            }))),
                        })
                    }
                }
                JSXElementChild::JSXExprContainer(c) => {
                    if let JSXExpr::Expr(e) = &c.expr {
                        Some(ExprOrSpread {
                            spread: None,
                            expr: e.clone(),
                        })
                    } else {
                        None
                    }
                }
                JSXElementChild::JSXSpreadChild(c) => Some(ExprOrSpread {
                    spread: Some(Default::default()),
                    expr: c.expr.clone(),
                }),
                JSXElementChild::JSXElement(inner) => {
                    let transformed = self.transform_jsx_element((**inner).clone());
                    Some(ExprOrSpread {
                        spread: None,
                        expr: Box::new(transformed),
                    })
                }
                JSXElementChild::JSXFragment(inner) => {
                    let transformed = self.transform_jsx_fragment(inner.clone());
                    Some(ExprOrSpread {
                        spread: None,
                        expr: Box::new(transformed),
                    })
                }
            })
            .collect();

        // Fragment expects props object with children array: Fragment({ children: [...] })
        let children_array = Expr::Array(ArrayLit {
            span: frag.span,
            elems: children.into_iter().map(Some).collect(),
        });

        let props_obj = Expr::Object(ObjectLit {
            span: frag.span,
            props: vec![PropOrSpread::Prop(Box::new(Prop::KeyValue(KeyValueProp {
                key: PropName::Ident(Ident::new("children".into(), frag.span)),
                value: Box::new(children_array),
            })))],
        });

        Expr::Call(CallExpr {
            span: frag.span,
            callee: Callee::Expr(Box::new(Expr::Ident(Ident::new(
                "Fragment".into(),
                frag.span,
            )))),
            args: vec![ExprOrSpread {
                spread: None,
                expr: Box::new(props_obj),
            }],
            type_args: None,
        })
    }
}

impl Fold for JsxVisitor {
    fn fold_expr(&mut self, e: Expr) -> Expr {
        match e.fold_children_with(self) {
            Expr::JSXElement(el) => self.transform_jsx_element(*el),
            Expr::JSXFragment(frag) => self.transform_jsx_fragment(frag),
            other => other,
        }
    }
}
