# Development Prompts Summary

This file summarizes the iterative prompts used to build the **1-D Magnetotelluric Explorer**.

## 1. Initial Scaffold
> Create a slim Web UI interactive app which solves the 1-D magnetotelluric problem for a given visualized 1-D model, and plots transfer functions over a range of periods. There should be control elements where a user can, in an interactive way, specify model parameters (layer thickness, depth, and conductivity) as well as change period range, the resulting transfer functions should then be displayed instantaneously. Deploy this locally and provide a link for me to try it.

## 2. Axis Scaling & Layout Refinement
> Make log x-scale for app. resistivity and phase. The depth axis should point down (depth = 0 is at the top). Do a more compact plot layout s.t. it fits on one screen page. Arrange mode plot vertically, next to app res and phase plots to the left.

## 3. Tick Formatting & Numerical Stability
> Format period ticks using %0.3e. Display grid lines. When y range gets very small (< 1 Ohm/m or degree), add a bit of range so the values do not appear oscilating because of numerical noise.

## 4. Decade Ticks & Depth Orientation
> Display period ticks for decades, i.e.: 1e-2, 1e-1, 1, 10, 100, etc. The model y axis should be reversed with y = 0 at the top.

## 5. Real-time Interaction
> Can you make the model plot interactive? So that I can move the layer nodes to change their thickness and resistivity.

## 6. Final Documentation
> Update docu, and add a separate PROMPT.md file summarizing the promts that were required for you to build this app.
