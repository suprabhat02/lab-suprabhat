# Security policy

Report a vulnerability privately through [GitHub vulnerability reporting](https://github.com/suprabhat02/lab-suprabhat/security/advisories/new). Include the affected page, browser and what happened. If the private form is unavailable, do not post sensitive details or a triggering share link in a public issue.

The site and its analysis engines are in scope. Examples include input that freezes a page or crashes a tool, or pasted HTML or CSS that executes or loads external resources. Vulnerabilities in third-party services should be reported to their operators.

Pasted input is parsed as data, never rendered as live markup or applied as CSS. The site's meta Content Security Policy permits same-origin scripts and allows inline scripts only by hash.

GitHub Pages controls response headers, including HSTS. A meta CSP cannot enforce `frame-ancestors`, and a meta tag cannot deliver Permissions-Policy. We accept these limitations for this static site: it has no logins or state-changing server actions, so the impact is low.
