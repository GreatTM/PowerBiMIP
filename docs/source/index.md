---
hide-toc: true
myst:
  html_meta:
    description: PowerBiMIP is a dedicated MATLAB solver built on YALMIP for linear bilevel mixed-integer programming (BiMIP) and two-stage robust optimization (TRO-LP) in power and energy systems.
---

```{title} A dedicated bilevel MIP solver for power and energy systems
```

<section class="pb-hero" aria-labelledby="a-dedicated-bilevel-mip-solver-for-power-and-energy-systems">
  <span id="powerbimip"></span>
  <span id="bilevel-mixed-integer-programming-for-power-and-energy-systems"></span>
  <canvas class="pb-hero-canvas" aria-hidden="true"></canvas>
  <div class="pb-hero-copy">
    <h1 id="a-dedicated-bilevel-mip-solver-for-power-and-energy-systems">A dedicated bilevel MIP solver <span class="pb-hero-accent">for power and energy systems</span></h1>
    <p class="pb-hero-lede">Formulate and solve linear bilevel mixed-integer programs and two-stage robust optimization models in MATLAB &amp; YALMIP, with continuous and integer decisions at both levels.</p>
    <div class="pb-actions">
      <a class="pb-button pb-button-primary" href="installation.html">Install PowerBiMIP</a>
      <a class="pb-button pb-hero-secondary" href="getting_started.html">Getting started</a>
    </div>
  </div>
  <button class="pb-hero-motion-toggle" type="button" aria-label="Pause background animation" aria-pressed="false" title="Pause background animation" hidden>
    <svg viewBox="0 0 14 14" fill="currentColor" aria-hidden="true" focusable="false">
      <path class="pb-motion-pause" d="M3 2h2.5v10H3zm5.5 0H11v10H8.5z"/>
      <path class="pb-motion-play" d="M4 1.7 12 7 4 12.3z"/>
    </svg>
  </button>
</section>

<div class="pb-home-wrap pb-workbench-wrap">
  <section class="pb-workbench" id="formulate-and-solve-in-yalmip-syntax" aria-label="Solver workbench">
  <span id="start-heading"></span>
  <div class="pb-workbench-toolbar">
    <div class="pb-tab-list" role="tablist" focusgroup="tablist nomemory" aria-label="Solver examples">
      <button type="button" id="pb-tab-bimip" role="tab" aria-selected="true" aria-controls="pb-panel-bimip" focusgroupstart><span class="pb-tab-file">solve_BiMIP.m</span><span class="pb-tab-description"> · Bilevel MIP</span></button>
      <button type="button" id="pb-tab-tro" role="tab" aria-selected="false" aria-controls="pb-panel-tro"><span class="pb-tab-file">solve_TRO.m</span><span class="pb-tab-description"> · Two-Stage Robust</span></button>
    </div>
    <button class="pb-copy-button pb-workbench-copy" type="button" aria-label="Copy code for solve_BiMIP.m" hidden>Copy code</button>
    <span class="pb-copy-status" role="status" aria-live="polite"></span>
  </div>
  <div class="pb-workbench-panels">
    <div id="pb-panel-bimip" role="tabpanel" aria-labelledby="pb-tab-bimip">
      <div class="pb-workbench-panel">
        <div class="pb-code-pane">

```matlab
yalmip('clear');

x = intvar(1, 1, 'full');   % Upper-level integer
z = intvar(1, 1, 'full');   % Lower-level integer
y = sdpvar(4, 1, 'full');   % Lower-level continuous
model.var_upper.x = x;
model.var_lower = struct('z', z, 'y', y);

A = [-25, 20; 1, 2; 2, -1; -2, -10];
b = [30; 10; 15; -15];
u = [x; z];

model.cons_upper = (x >= 0) + (A * u <= b);
model.cons_lower = (A * u <= b + y) + (z >= 0) + (y >= 0);
model.obj_upper = -x - 10 * z;
model.obj_lower = z + 1e3 * sum(y, 'all');

ops = BiMIPsettings('perspective', 'optimistic', ...
                    'method', 'exact_KKT', 'solver', 'gurobi');
[Solution, BiMIP_record] = solve_BiMIP(model, ops);
```

</div>
        <div class="pb-formulation-pane">
          <div class="pb-stage-model" id="pb-panel-math">
            <p class="pb-stage-label">Mathematical formulation</p>

$$
\begin{aligned}
\min_{x_u,z_u,x_l,z_l}\; &
  c_u^\top x_u + d_u^\top z_u + e_u^\top x_l + f_u^\top z_l\\
\text{s.t.}\; & (x_u,z_u,x_l,z_l) \in \Omega_u,\\
& (x_l,z_l) \in \arg\min_{(x,z)\in\Omega_l(x_u,z_u)}
  \bigl(e_l^\top x+f_l^\top z\bigr).
\end{aligned}
$$

Polyhedral $\Omega_u$ and $\Omega_l(x_u,z_u)$ · OBL and PBL models.

</div>
          <div class="pb-stage-output">
            <p class="pb-stage-label">Solution</p>
            <p class="pb-stage-result">3 iterations · Gap 0.00% <span>x = 2, z = 2 · obj = −22.00</span></p>
            <p class="pb-stage-backends">Gurobi · CPLEX · COPT · MOSEK</p>
          </div>
        </div>
      </div>
    </div>
    <div id="pb-panel-tro" role="tabpanel" aria-labelledby="pb-tab-tro" hidden="until-found">
      <div class="pb-workbench-panel">
        <div class="pb-code-pane">

```matlab
yalmip('clear');
f = [400; 414; 326]; c = [18; 25; 20]; d0 = [206; 274; 220];
T = [22, 33, 24; 33, 23, 30; 20, 25, 27];

y = binvar(3, 1, 'full');    % Facility open/close
z = sdpvar(3, 1, 'full');    % Facility capacity
g = sdpvar(3, 1, 'full');    % Demand uncertainty
x = sdpvar(3, 3, 'full');    % Recourse shipments
model.var_1st = struct('y', y, 'z', z);
model.var_uncertain = g;
model.var_2nd.x = x;

model.cons_1st = (z >= 0) + (sum(z) >= 772) + (z <= 800 * y);
model.cons_2nd = (x(:) >= 0) + (sum(x, 2) <= z) + ...
                 (sum(x, 1)' >= d0 + 40 * g);
model.cons_uncertainty = (g >= 0) + (g <= 1) + ...
                          (sum(g) <= 1.8) + (sum(g(1:2)) <= 1.2);
model.obj_1st = f' * y + c' * z;
model.obj_2nd = sum(sum(T .* x));

ops = TROsettings('mode', 'exact_KKT', 'solver', 'gurobi');
[Solution, Robust_record] = solve_TRO(model, ops);
```

</div>
        <div class="pb-formulation-pane">
          <div class="pb-stage-model">
            <p class="pb-stage-label">Mathematical formulation</p>

$$
\begin{aligned}
\min_{y,z}\quad & f^\top y+c^\top z+
  \max_{g\in\mathcal{G}}\;
  \min_{x\in\mathcal{X}(z,g),\;x\ge 0}\sum_{i,j} T_{ij}x_{ij}\\
\text{s.t.}\quad & (y,z)\in\mathcal{Y}.
\end{aligned}
$$

C&amp;CG solves the recourse subproblems as bilevel LPs.

</div>
          <div class="pb-stage-output">
            <p class="pb-stage-label">Solution</p>
            <p class="pb-stage-result">3 C&amp;CG iterations · Gap 0.00% <span>Worst-case UB = 33,680.0</span></p>
            <p class="pb-stage-backends">Gurobi · CPLEX · COPT · MOSEK</p>
          </div>
        </div>
      </div>
    </div>
  </div>
  </section>
</div>

<div class="pb-home-wrap">
  <section class="pb-home-section pb-capabilities" id="supported-models-and-methods" aria-labelledby="capabilities-heading">
    <h2 id="capabilities-heading">Supported models and methods</h2>
    <div class="pb-capability-grid">
      <article>
        <h3>Mixed-integer variables at both levels</h3>
        <p>Use continuous, binary, and integer variables in both upper and lower problems with linear objectives and constraints.</p>
      </article>
      <article>
        <h3>Optimistic and pessimistic perspectives</h3>
        <p>Solve optimistic models with coupled upper-level constraints and pessimistic models with uncoupled upper-level constraints.</p>
      </article>
      <article>
        <h3>Exact R&amp;D and fast penalty methods</h3>
        <p>Choose exact reformulation and decomposition with KKT or strong duality, or use the L1-penalty <code>quick</code> method for optimistic BiMIP and TRO-LP models.</p>
      </article>
      <article>
        <h3>Two-stage robust C&amp;CG and MibS I/O</h3>
        <p>Solve two-stage robust models with linear recourse using <code>solve_TRO</code>. Read and write MibS <code>.mps</code> and <code>.aux</code> files.</p>
      </article>
    </div>
  </section>

<section class="pb-home-section pb-comparison" id="benchmark-and-ecosystem" aria-labelledby="comparison-with-existing-toolboxes">
  <header class="pb-section-heading">
    <h2 id="comparison-with-existing-toolboxes">Comparison with existing toolboxes</h2>
    <a id="benchmark-against-mibs" href="case_library.html#transmission-grid-vulnerability-analysis">RTS-96 benchmark vs. MibS</a>
  </header>
  <p class="pb-table-hint">Scroll to see all columns.</p>

| Toolbox | Platform | Lower-level integers | Optimistic | Pessimistic |
| :--- | :--- | :---: | :---: | :---: |
| YALMIP | MATLAB | | <span class="pb-check">✓</span> | |
| Pyomo/PAO | Python | | <span class="pb-check">✓</span> | |
| BilevelJuMP | Julia | | <span class="pb-check">✓</span> | |
| GAMS/EMP | GAMS | | <span class="pb-check">✓</span> | |
| MibS | C++ | <span class="pb-check">✓</span> | <span class="pb-check">✓</span><sup>1</sup> | |
| PowerBiMIP | MATLAB (Python<sup>2</sup>) | <span class="pb-check">✓</span> | <span class="pb-check">✓</span> | <span class="pb-check">✓</span> |

<p class="pb-comparison-notes"><sup>1</sup> MibS currently supports cases with pure integer connecting variables.<br>
<sup>2</sup> Python with Pyomo modeling support is in development. Checkmarks describe the MATLAB version.</p>
</section>

<section class="pb-home-section pb-cases" id="power-and-energy-system-cases" aria-labelledby="case-studies-heading">
  <header class="pb-section-heading">
    <h2 id="case-studies-heading">Power and energy system cases</h2>
    <a href="case_library.html">All 14 scripts in Case library</a>
  </header>
  <div class="pb-case-list">
    <article class="pb-case-row">
      <h3><a class="card-link" href="case_library.html#transmission-grid-vulnerability-analysis">Transmission grid vulnerability analysis</a></h3>
      <p>Finds the most disruptive <var>K</var> line outages under optimal redispatch and corrective switching.</p>
      <p class="pb-case-meta">RTS-96 · 38+38 binary</p>
    </article>
    <article class="pb-case-row">
      <h3><a class="card-link" href="case_library.html#decision-focused-forecasting-and-unit-commitment">Decision-focused forecasting and unit commitment</a></h3>
      <p>Trains renewable forecasts for day-ahead commitment and real-time dispatch cost.</p>
      <p class="pb-case-meta">IEEE 118 · 22,680 binary</p>
    </article>
    <article class="pb-case-row">
      <h3><a class="card-link" href="case_library.html#adaptive-robust-dispatch-of-integrated-energy-systems">Adaptive robust dispatch of integrated energy systems</a></h3>
      <p>Schedules electricity, heat, and storage under four polyhedral uncertainty sets.</p>
      <p class="pb-case-meta">33-bus IES · 24h C&amp;CG</p>
    </article>
  </div>
</section>

<div class="pb-home-section pb-reference-grid">
  <section id="citation-and-license" aria-labelledby="paper-heading">
    <h2 id="paper-heading">Citation</h2>
    <p class="pb-home-citation" id="pb-home-citation-en">[1] Y. Wu, S. Lu, W. Gu, B. Zeng, Y. Xu and M. Chen, "<strong>PowerBiMIP: A Standardized Modeling Framework and Solver for Bilevel Mixed-Integer Programming in Power and Energy Systems</strong>," Proceedings of the CSEE, 2026, pp. 1-18, doi: <a href="https://doi.org/10.13334/j.0258-8013.pcsee.261230">10.13334/j.0258-8013.pcsee.261230</a>.</p>
    <p class="pb-home-citation" id="pb-home-citation-zh" lang="zh-CN">[1] 吴晔敏,陆帅,顾伟,等.PowerBiMIP：面向电力能源系统优化的规范化双层混合整数规划建模与求解器[J/OL].中国电机工程学报,1-18[2026-09-21].DOI:10.13334/j.0258-8013.pcsee.261230.</p>
    <div class="pb-citation-actions">
      <button class="pb-copy-citation" type="button" data-copy-target="pb-home-citation-en" aria-label="Copy English citation" hidden>Copy English</button>
      <span class="pb-copy-status" role="status" aria-live="polite"></span>
      <button class="pb-copy-citation" type="button" data-copy-target="pb-home-citation-zh" aria-label="Copy Chinese citation" hidden>Copy Chinese</button>
      <span class="pb-copy-status" role="status" aria-live="polite"></span>
      <a href="citation.html">BibTeX &amp; license</a>
    </div>
  </section>
  <section id="contact" aria-labelledby="community-heading">
    <h2 id="community-heading">Roadmap and contact</h2>
    <p>Requires MATLAB R2019b+ and YALMIP with Gurobi, CPLEX, COPT, or MOSEK. Python modeling support with Pyomo is in development.</p>
    <p class="pb-contact-links">
      <a href="https://github.com/GreatTM/PowerBiMIP/issues">GitHub Issues</a>
      <a href="mailto:yemin.wu@seu.edu.cn">yemin.wu@seu.edu.cn</a>
    </p>
    <p>PowerBiMIP is licensed for academic and non-commercial research only (<a href="https://github.com/GreatTM/PowerBiMIP/blob/main/LICENSE">LICENSE</a>).</p>
  </section>
</div>
</div>

```{toctree}
:hidden:
:maxdepth: 2

Installation <installation>
Getting started <getting_started>
Case library <case_library>
Citation and license <citation>
```
