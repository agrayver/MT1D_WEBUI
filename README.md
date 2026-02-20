# 1-D Magnetotelluric Explorer

An interactive web-based tool for solving the 1-D magnetotelluric (MT) forward problem. This application allows geophysicists and students to visualize earth models and their corresponding electromagnetic transfer functions in real-time.

## Features

- **Interactive Earth Model:**
  - **Visual Editing:** Drag layer boundaries (horizontal handles) to change thickness/depth.
  - **Resistivity Control:** Drag vertical layer segments to adjust resistivity on a logarithmic scale.
  - **Dynamic Layers:** Add or remove layers via the control panel.
  
- **Real-time Visualization:**
  - **Apparent Resistivity ($\rho_a$):** Log-log plot featuring clean decade ticks and scientific notation.
  - **Phase ($\phi$):** Semi-log plot of impedance phase ($0-90^\circ$).
  - **Automatic Scaling:** Intelligent axis domains to prevent numerical jitter on flat responses.

- **Configurable Period Range:**
  - analyze responses from high frequency ($10^{-6}$ s) to long period ($10^6$ s).

## Theory

The solver uses the **Cagniard-Tikhonov recursive algorithm** for 1-D layered earth models.

For an $N$-layered earth, the impedance $Z_n$ at the top of the $n$-th layer is calculated recursively from the bottom up:

1.  **Bottom Half-Space ($n=N$):**
    $$Z_N = \sqrt{i\omega\mu_0\rho_N}$$

2.  **Recursive Step (for $n = N-1$ to $1$):**
    $$Z_n = Z_{0n} \frac{Z_{n+1} + Z_{0n} \tanh(k_n h_n)}{Z_{0n} + Z_{n+1} \tanh(k_n h_n)}$$

    Where:
    - $\omega = 2\pi / T$ (Angular frequency)
    - $\mu_0 = 4\pi \times 10^{-7}$ H/m (Magnetic permeability of free space)
    - $\rho_n$ = Resistivity of layer $n$
    - $h_n$ = Thickness of layer $n$
    - $k_n = \sqrt{i\omega\mu_0 / \rho_n}$ (Propagation constant)
    - $Z_{0n} = \sqrt{i\omega\mu_0\rho_n}$ (Intrinsic impedance of layer $n$)

## Getting Started

### Installation

1.  Install dependencies:
    ```bash
    npm install
    ```

2.  Run locally:
    ```bash
    npm run dev
    ```

Open your browser to `http://localhost:5173`.

## Built With

- **React & Vite**
- **Recharts** (Transfer Functions)
- **Custom SVG** (Interactive Earth Model)
- **Math.js** (Complex arithmetic)
