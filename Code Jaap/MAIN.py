#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Created on Tue Aug  1 11:14:25 2023

@author: jaapgoris
"""

import os
#os.environ['GRB_LICENSE_FILE'] = 'C:\\Users\\bonnebogaert\\Desktop\\Projects\\CablePoolingCongestieBatterij\\Code Bonne\\CablePoolingApp\\flask-server\\gurobi.lic'
os.environ['GRB_LICENSE_FILE'] = 'D:\\OneDrive\\Bureaublad\\project\\CablePoolingCongestieBatterij\\Code Bonne\\CablePoolingApp\\flask-server\\gurobi_home.lic'


import pyomo.environ as pyo
import pandas as pd

# Load dataset
df = pd.read_excel('Model4a.xlsx')

# Define sets
timesteps = df.index.tolist()

# Define parameters
price_i_charge = {t: df.loc[t, 'Charge Price I'] for t in timesteps}
price_i_discharge = {t: df.loc[t, 'Discharge Price I'] for t in timesteps}
price_c = {t: df.loc[t, 'Price C'] if not pd.isnull(df.loc[t, 'Price C']) else None for t in timesteps}
volume_c = {t: df.loc[t, 'Volume C'] if not pd.isnull(df.loc[t, 'Volume C']) else None for t in timesteps}
renewable_generation = {t: df.loc[t, 'Renewable Energy Generation'] for t in timesteps}
efficiency = 0.922
max_soc = 112
min_soc = 0
charge_rate = 14
discharge_rate = 14
charge_cost = 41.79
discharge_cost = 41.79
curtailment_cost = 74.48
weekly_intervals = [timesteps[i:i + 672] for i in range(0, len(timesteps), 672)]
weekly_intervals_count = len(weekly_intervals)
KWcontract_costs = 54480 #13.62*4000=54480
KWmax_costs = 3840 #0,96*4000=3840

# Define model
model = pyo.ConcreteModel()

# Define decision variables
model.charge_i = pyo.Var(timesteps, within=pyo.NonNegativeReals)
model.discharge_i = pyo.Var(timesteps, within=pyo.NonNegativeReals)
model.charge_c = pyo.Var(timesteps, within=pyo.NonNegativeReals)
model.discharge_c = pyo.Var(timesteps, within=pyo.NonNegativeReals)
model.curtail_renewable = pyo.Var(timesteps, within=pyo.NonNegativeReals)
model.soc = pyo.Var(timesteps, within=pyo.NonNegativeReals, bounds=(min_soc, max_soc))
model.grid_charge_peak = pyo.Var(within=pyo.NonNegativeReals)
model.grid_max_charge_peak = pyo.Var(range(weekly_intervals_count), within=pyo.NonNegativeReals)

# Define objective function
def objective_rule(model):
    # Initialize your sum accumulator
    total = 0

    # Iterate through each time step
    for t in timesteps:
        if price_c[t] is not None and volume_c[t] is not None:
            total += (
                price_i_discharge[t] * efficiency * model.discharge_i[t]
                - price_i_charge[t] * efficiency * model.charge_i[t]
                - charge_cost * model.charge_i[t]
                - discharge_cost * model.discharge_i[t]
                + price_c[t] * efficiency * model.discharge_c[t]
                - price_c[t] * efficiency * model.charge_c[t]
                - charge_cost * model.charge_c[t]
                - discharge_cost * model.discharge_c[t]
                - curtailment_cost * model.curtail_renewable[t]
            )
        else:
            total += (
                price_i_discharge[t] * efficiency * model.discharge_i[t]
                - price_i_charge[t] * efficiency * model.charge_i[t]
                - charge_cost * model.charge_i[t]
                - discharge_cost * model.discharge_i[t]
                - curtailment_cost * model.curtail_renewable[t]
            )

    # Add other components
    total -= model.grid_charge_peak * KWcontract_costs  
    total -= sum(model.grid_max_charge_peak[w] * KWmax_costs for w in range(weekly_intervals_count))

    return total

model.obj = pyo.Objective(rule=objective_rule, sense=pyo.maximize)

# Define constraints
model.charge_discharge_con = pyo.ConstraintList()
for t in timesteps:
    # Charging and discharging on both markets cannot occur simultaneously
    model.charge_discharge_con.add(
        model.charge_i[t] + model.discharge_i[t] <= 14
    )
    model.charge_discharge_con.add(
        model.charge_c[t] + model.discharge_c[t] <= 14
    )

    # trading on one market per interval
    model.charge_discharge_con.add(
        model.charge_i[t] + model.discharge_i[t] + model.charge_c[t] + model.discharge_c[t] <= 14
    )

    # Combined charge and discharge rates at both markets must be respected
    model.charge_discharge_con.add(
        model.discharge_i[t] + model.discharge_c[t] + renewable_generation[t] - model.curtail_renewable[t] <= 50
    )

    # Combined charge and discharge rates at both markets must be respected
    if price_c[t] is None:
        model.charge_discharge_con.add(
            model.discharge_i[t] + renewable_generation[t] - model.curtail_renewable[t] <= 50
        )

    # Combined charge and discharge rates at both markets must be respected
    model.charge_discharge_con.add(
        model.charge_i[t] + model.charge_c[t] <= charge_rate
    )
    model.charge_discharge_con.add(
        model.discharge_i[t] + model.discharge_c[t] <= discharge_rate
    )

    # Charge rate on Price C market cannot exceed Volume C (when Volume C is positive)
    if volume_c[t] is not None and volume_c[t] > 0:
        model.charge_discharge_con.add(model.charge_c[t] <= volume_c[t])

    # Discharge rate on Price C market cannot exceed Volume C (when Volume C is negative)
    if volume_c[t] is not None and volume_c[t] < 0:
        model.charge_discharge_con.add(model.discharge_c[t] <= abs(volume_c[t]))

def soc_rule(model, t):
    if t == timesteps[0]:
        return model.soc[t] == 50
    else:
        # Update the state of charge based on operations on both markets
        if price_c[t] is not None and volume_c[t] is not None:
            return model.soc[t] == (
                model.soc[t-1]
                + efficiency * model.charge_i[t] + efficiency * model.charge_c[t]
                - efficiency * model.discharge_i[t] - efficiency * model.discharge_c[t]
            )
        else:
            return model.soc[t] == (
                model.soc[t-1]
                + efficiency * model.charge_i[t]
                - efficiency * model.discharge_i[t]
            )
model.soc_con = pyo.Constraint(timesteps, rule=soc_rule)

model.max_soc_con = pyo.ConstraintList()
for t in timesteps:
    model.max_soc_con.add(model.soc[t] <= max_soc)

model.min_soc_con = pyo.ConstraintList()
for t in timesteps:
    model.min_soc_con.add(model.soc[t] >= min_soc)

# Maximum grid charge peak constraint
model.grid_charge_peak_con = pyo.Constraint(timesteps, rule=lambda model, t: model.charge_i[t] + model.charge_c[t] - renewable_generation[t] <= model.grid_charge_peak)

# Maximum grid charge peak constraint for KWmax costs
model.grid_max_charge_peak_con = pyo.ConstraintList()
for w in range(weekly_intervals_count):
    for t in weekly_intervals[w]:
        model.grid_max_charge_peak_con.add(
            model.charge_i[t] + model.charge_c[t] - renewable_generation[t] <= model.grid_max_charge_peak[w]
        )

# Solve model
solver = pyo.SolverFactory('gurobi')
results = solver.solve(model, tee=True)

# Calculate total KWmax costs
total_kwmax_costs = sum(model.grid_max_charge_peak[w].value * KWmax_costs for w in range(weekly_intervals_count))

# Print grid charge peak, KWmax costs, and total costs
print("Grid Charge Peak * KWcontract_costs:", model.grid_charge_peak.value * KWcontract_costs)
for w in range(weekly_intervals_count):
    print("Week", w+1, "Grid Max Charge Peak * KWmax_costs:", model.grid_max_charge_peak[w].value * KWmax_costs)
print("Total Costs:", model.grid_charge_peak.value * KWcontract_costs + total_kwmax_costs)

grid_max_charge_peak_values = [model.grid_max_charge_peak[i].value for i in range(len(model.grid_max_charge_peak))]
grid_max_charge_peak_values.extend([None] * (len(timesteps) - len(model.grid_max_charge_peak)))


# Export results to Excel file
output_df = pd.DataFrame({
    'Charge I': [model.charge_i[t].value for t in timesteps],
    'Discharge I': [model.discharge_i[t].value for t in timesteps],
    'Charge C': [model.charge_c[t].value if price_c[t] is not None else None for t in timesteps],
    'Discharge C': [model.discharge_c[t].value if price_c[t] is not None else None for t in timesteps],
    'Curtailment Renewable': [model.curtail_renewable[t].value for t in timesteps],
    'State of Charge': [model.soc[t].value for t in timesteps],
    "grid_max_charge_peak": grid_max_charge_peak_values,
    'Income Price C': [
        price_c[t] * efficiency * model.discharge_c[t].value - price_c[t] * efficiency * model.charge_c[t].value
        if price_c[t] is not None and volume_c[t] is not None
        else None
        for t in timesteps
    ],
    'Income Price I': [
        price_i_discharge[t] * efficiency * model.discharge_i[t].value
        - price_i_charge[t] * efficiency * model.charge_i[t].value
        for t in timesteps
    ],
    'Profit': [
        price_i_discharge[t] * efficiency * model.discharge_i[t].value
        - price_i_charge[t] * efficiency * model.charge_i[t].value
        - charge_cost * model.charge_i[t].value
        - discharge_cost * model.discharge_i[t].value
        + (price_c[t] * efficiency * model.discharge_c[t].value - price_c[t] * efficiency * model.charge_c[t].value
           - charge_cost * model.charge_c[t].value - discharge_cost * model.discharge_c[t].value) * (price_c[t] is not None and volume_c[t] is not None)
        - curtailment_cost * model.curtail_renewable[t].value
        if price_c[t] is not None and volume_c[t] is not None
        else (
            price_i_discharge[t] * efficiency * model.discharge_i[t].value
            - price_i_charge[t] * efficiency * model.charge_i[t].value
            - charge_cost * model.charge_i[t].value
            - discharge_cost * model.discharge_i[t].value
            - curtailment_cost * model.curtail_renewable[t].value
        )
        for t in timesteps
    ],
    'Revenue': [
        price_i_discharge[t] * efficiency * model.discharge_i[t].value
        - price_i_charge[t] * efficiency * model.charge_i[t].value
        + (price_c[t] * efficiency * model.discharge_c[t].value - price_c[t] * efficiency * model.charge_c[t].value) * (price_c[t] is not None and volume_c[t] is not None)
        if price_c[t] is not None and volume_c[t] is not None
        else (
            price_i_discharge[t] * efficiency * model.discharge_i[t].value
            - price_i_charge[t] * efficiency * model.charge_i[t].value
        )
        for t in timesteps
    ]
})

#total revenue from output_df
total_revenue = output_df['Revenue'].sum()

#total profit from output_df
total_profit = output_df['Profit'].sum()

print("Total Revenue:", total_revenue)
print("Total Profit:", total_profit)

output_df.to_excel('VentolinesWMW_output.xlsx', index=False)
