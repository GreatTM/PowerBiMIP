"""Build the PowerBiMIP website locally and on Read the Docs."""
import os
from pathlib import PurePosixPath

from docutils import nodes

project = "PowerBiMIP"
copyright = "2026, Yemin Wu"
author = "Yemin Wu"
language = "en"
extensions = ["myst_parser"]
myst_enable_extensions = ["colon_fence", "dollarmath"]
myst_heading_anchors = 2
templates_path = ["_templates"]
exclude_patterns = []
html_theme = "furo"
html_title = "PowerBiMIP"
html_favicon = "_static/favicon.svg"
html_static_path = ["_static"]
html_css_files = ["custom.css", "home.css"]
html_js_files = [("site.js", {"defer": "defer"})]
html_baseurl = os.environ.get("READTHEDOCS_CANONICAL_URL", "https://docs.powerbimip.com/en/latest/")
html_sidebars = {
    "**": [
        "sidebar/brand.html",
        "sidebar/search.html",
        "sidebar/scroll-start.html",
        "sidebar/navigation.html",
        "sidebar/project-link.html",
        "sidebar/ethical-ads.html",
        "sidebar/scroll-end.html",
        "sidebar/variant-selector.html",
    ],
}

theme_variables = {
    "font-stack": '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    "font-stack--headings": "var(--font-stack)",
    "font-stack--monospace": '"JetBrains Mono", ui-monospace, "SFMono-Regular", Consolas, "Liberation Mono", monospace',
    "color-background-primary": "var(--pb-canvas)",
    "color-background-secondary": "var(--pb-sidebar)",
    "color-background-border": "var(--pb-border)",
    "color-foreground-primary": "var(--pb-prose)",
    "color-foreground-secondary": "var(--pb-muted)",
    "color-foreground-muted": "var(--pb-muted)",
    "color-brand-primary": "var(--pb-accent)",
    "color-brand-content": "var(--pb-accent)",
    "color-link": "var(--pb-accent)",
    "color-link--hover": "var(--pb-accent-hover)",
    "color-link--visited": "var(--pb-accent)",
    "color-link--visited--hover": "var(--pb-accent-hover)",
    "color-link-underline": "var(--pb-accent)",
    "color-link-underline--hover": "currentColor",
    "color-link-underline--visited": "var(--pb-accent)",
    "color-link-underline--visited--hover": "currentColor",
    "color-sidebar-link-text": "var(--pb-ink)",
    "color-sidebar-link-text--top-level": "var(--pb-ink)",
    "color-sidebar-item-background--current": "var(--pb-accent-wash)",
    "color-sidebar-item-background--hover": "var(--pb-accent-wash)",
    "color-sidebar-search-background": "var(--pb-canvas)",
    "color-sidebar-search-background--focus": "var(--pb-canvas)",
    "color-sidebar-search-text": "var(--pb-ink)",
    "color-sidebar-search-icon": "var(--pb-muted)",
    "color-inline-code-background": "var(--pb-surface)",
    "color-code-background": "var(--pb-code-surface)",
    "color-code-foreground": "var(--pb-prose)",
    "color-table-header-background": "var(--pb-surface)",
    "color-table-border": "var(--pb-border)",
    "color-highlight-on-target": "var(--pb-accent-wash)",
    "sidebar-item-font-size": "0.9375rem",
    "sidebar-caption-font-size": "0.875rem",
    "sidebar-search-input-font-size": "0.9375rem",
    "admonition-font-size": "1rem",
    "admonition-title-font-size": "1rem",
}

html_theme_options = {
    "sidebar_hide_name": True,
    "source_repository": "https://github.com/GreatTM/PowerBiMIP/",
    "source_branch": "main",
    "source_directory": "docs/source/",
    "top_of_page_buttons": ["edit"],
    "light_css_variables": {
        **theme_variables,
        "pb-canvas": "#ffffff",
        "pb-elevated": "#ffffff",
        "pb-surface": "#f6f8fb",
        "pb-sidebar": "var(--pb-surface)",
        "pb-border": "#e2e8f0",
        "pb-border-strong": "#cbd5e1",
        "pb-ink": "#121826",
        "pb-prose": "#334155",
        "pb-muted": "#475569",
        "pb-subtle": "#55657a",
        "pb-primary": "#174ea6",
        "pb-primary-hover": "#123d82",
        "pb-accent": "#174ea6",
        "pb-accent-hover": "#0f3570",
        "pb-accent-wash": "rgba(23, 78, 166, 0.06)",
        "pb-warn": "#b45309",
        "pb-warn-wash": "rgba(180, 83, 9, 0.07)",
        "pb-focus": "#174ea6",
        "pb-code-surface": "var(--pb-surface)",
        "pb-code-rule": "var(--pb-border)",
        "pb-code-keyword": "#0369a1",
        "pb-code-string": "#70456e",
        "pb-code-comment": "var(--pb-subtle)",
        "pb-tab-accent": "var(--pb-primary)",
    },
    "dark_css_variables": {
        **theme_variables,
        "pb-canvas": "#0c1220",
        "pb-elevated": "#131c2e",
        "pb-surface": "#162033",
        "pb-sidebar": "var(--pb-surface)",
        "pb-border": "#26334d",
        "pb-border-strong": "#364766",
        "pb-ink": "#f8fafc",
        "pb-prose": "#e2e8f0",
        "pb-muted": "#cbd5e1",
        "pb-subtle": "#94a3b8",
        "pb-primary": "#1d4ed8",
        "pb-primary-hover": "#2563eb",
        "pb-accent": "#7dd3fc",
        "pb-accent-hover": "#bae6fd",
        "pb-accent-wash": "rgba(125, 211, 252, 0.09)",
        "pb-warn": "#fbbf24",
        "pb-warn-wash": "rgba(251, 191, 36, 0.09)",
        "pb-focus": "#7dd3fc",
        "pb-code-surface": "var(--pb-elevated)",
        "pb-code-rule": "var(--pb-border)",
        "pb-code-keyword": "#9bc9ff",
        "pb-code-string": "#e2c4f1",
        "pb-code-comment": "#b3c2d6",
        "pb-tab-accent": "var(--pb-accent)",
    },
}


def prepare_case_figure(app, doctree):
    if app.builder.format != "html":
        return
    for image in doctree.findall(nodes.image):
        path = PurePosixPath(image["uri"])
        if path.parent != PurePosixPath("_static/figures") or path.stem != "powerbimip-mibs-time-to-gap":
            continue
        # Normalize the existing figure reference before Sphinx collects its assets.
        image["uri"] = str(path.with_suffix(".webp"))
        image["width"], image["height"] = "3355", "2451"
        image["loading"] = "lazy"


def setup(app):
    app.connect("doctree-read", prepare_case_figure, priority=400)
    return {"parallel_read_safe": True, "parallel_write_safe": True}
