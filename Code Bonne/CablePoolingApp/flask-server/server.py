from flask import Flask, jsonify, request
from flask_cors import CORS
from Computation import Computation
from model.responseModel import responseModel
import threading
import uuid
import pandas as pd
import os
import sys

app = Flask(__name__)
CORS(app)

results = {}
task_statuses = {}
computations = {}
run_status = {}

def safe_float_convert(val, return_int=False):
    if val is None:
        return None

    if isinstance(val, (float, int)):
        return int(val) if return_int and val == int(val) else float(val)

    if isinstance(val, str):
        cleaned_value = val.replace(',', '.').replace('€', '').replace(' ', '')
        try:
            f_val = float(cleaned_value)
            return int(f_val) if return_int and f_val == int(f_val) else f_val
        except ValueError:
            pass  # Handle below

    return None

def threaded_compute_task(task_id, data):
    print("Starting computation for task ID: ", task_id)
    
    #TODO: check for irregularities in data
    
    success = 1
    
    # Use list comprehension with the utility function.
    # FIXME : check for strings, floats, it needs to be correct format when it comes in
    timesteps = [safe_float_convert(step, return_int=True) for step in data.get('timesteps', [])]
    price_i_charge = [safe_float_convert(val) for val in data.get('priceICharge', [])]
    price_i_discharge = [safe_float_convert(val) for val in data.get('priceIDischarge', [])]
    price_c = [safe_float_convert(val) for val in data.get('priceC', [])]
    volume_c = [safe_float_convert(val) for val in data.get('volumeC', [])]
    renewable_generation = [safe_float_convert(val) for val in data.get('renewableGeneration', [])]

    weekly_intervals_int = [[safe_float_convert(item, return_int=True) for item in sublist] for sublist in data.get('weeklyIntervals', [])]
    weekly_intervals_count = len(weekly_intervals_int)
    
    # For singular float values, use the utility function directly.
    efficiency = safe_float_convert(data.get('efficiency'))
    charge_rate = safe_float_convert(data.get('charge_rate'))
    discharge_rate = safe_float_convert(data.get('discharge_rate'))
    Bess_value = safe_float_convert(data.get('bess_cvalue'))
    charge_cost = safe_float_convert(data.get('charge_cost'))
    discharge_cost = safe_float_convert(data.get('discharge_cost'))
    curtailment_cost = safe_float_convert(data.get('curtailment_cost'))
    KWcontract_costs = safe_float_convert(data.get('kwcontract_costs'))
    KWmax_costs = safe_float_convert(data.get('kwmax_costs'))
    solver = data.get('solver')
    
    # Checking single values for None
    single_values_to_check = {
        'efficiency': efficiency,
        'charge_rate': charge_rate,
        'discharge_rate': discharge_rate,
        'Bess_value': Bess_value,
        'charge_cost': charge_cost,
        'discharge_cost': discharge_cost,
        'curtailment_cost': curtailment_cost,
        'KWcontract_costs': KWcontract_costs,
        'KWmax_costs': KWmax_costs,
        'solver': solver
    }
    
    for name, single_val in single_values_to_check.items():
        if single_val is None:
            print(f"{name} is None.")
            success = 0
    
    if success == 1:
        comp = Computation()
        computations[task_id] = comp
        
        solver_results, modelConstrained = comp.start_computation(
            solver, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, renewable_generation, 
            efficiency, charge_rate, discharge_rate, Bess_value, charge_cost, discharge_cost, 
            curtailment_cost, weekly_intervals_int, weekly_intervals_count, KWcontract_costs, KWmax_costs
        )
        
        if solver_results is not None:
            export_results(modelConstrained, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, efficiency, charge_cost, discharge_cost, curtailment_cost)
            
            result = responseModel(solver_results, modelConstrained, timesteps, efficiency, data, charge_cost, discharge_cost, curtailment_cost, price_c, price_i_charge, price_i_discharge, volume_c)
            result_data = result.to_dict()
            results[task_id] = result_data        
            task_statuses[task_id] = "completed"
            
            print("Task ID", task_id, "completed.")
        else:
            print("Task ID", task_id, "failed.")
            task_statuses[task_id] = "failed"
    else:
        print("Something is null")
        print("Task ID", task_id, "failed.")
        task_statuses[task_id] = "failed"        
    
@app.route('/compute_model', methods=['POST'])
def compute_model():
    print("API-POST: /compute_model")
    data = request.json
    task_id = str(uuid.uuid4())  # Generate a unique task ID
    print("Generated Task ID:", task_id)
    task_statuses[task_id] = "pending"  # Set the initial status as pending
    thread = threading.Thread(target=threaded_compute_task, args=(task_id, data))
    thread.start()
    return jsonify({"task_id": task_id}), 202

@app.route('/compute_status/<task_id>', methods=['GET'])
def compute_status(task_id):    
    if task_id in results:
        print("send result")
        result_data = results[task_id]
        result_data["state"] = "SUCCESS"
        data_size_str = get_data_size(result_data)
        result_data["size"] = data_size_str
        
        return jsonify(result_data)
    elif task_id in task_statuses:
        status = task_statuses[task_id]
        if status == "completed":
            return jsonify({"status": "completed"})
        elif status == "pending":
            comp = computations.get(task_id)
            run_status[task_id] = comp.get_run_status() 
            return jsonify({"status": "pending", "run_status": run_status[task_id]})
        elif status == "failed":
            result_data = results[task_id]
            result_data["state"] = "FAILURE"
            return jsonify(result_data)
    else:
        return jsonify({"status": "task not found"}), 404

#Utils.py
def get_data_size(json_data):
    data_size = sys.getsizeof(json_data)
    
    # Convert to KB or MB for readability
    if data_size < 1024:
        size_str = f"{data_size} bytes"
    elif 1024 <= data_size < 1024 * 1024:
        size_str = f"{data_size / 1024:.2f} KB"
    else:
        size_str = f"{data_size / (1024 * 1024):.2f} MB"

    print(f"Data size: {size_str}")

    return size_str

@app.route('/get_state', methods=['GET'])
def get_state():
    return jsonify({"state": "running"})

#Temporary API for testing UI, with last results
@app.route('/get_last_results', methods=['GET'])
def get_last_results():
    # Check if there are results
    if results:
        last_task_id = list(results.keys())[-1]
        last_result = results[last_task_id]
        return jsonify(last_result)
    else:
        return jsonify({"error": "No results available"})

def export_results(model, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, efficiency, charge_cost, discharge_cost, curtailment_cost):
    # Export results to Excel file
    output_df = pd.DataFrame({
        'Charge I': [model.charge_i[t].value for t in timesteps],
        'Discharge I': [model.discharge_i[t].value for t in timesteps],
        'Charge C': [model.charge_c[t].value if price_c[t] is not None else None for t in timesteps],
        'Discharge C': [model.discharge_c[t].value if price_c[t] is not None else None for t in timesteps],
        'Curtailment Renewable': [model.curtail_renewable[t].value for t in timesteps],
        'State of Charge': [model.soc[t].value for t in timesteps],
        'Income Price C': [
            price_c[t] * efficiency * model.discharge_c[t].value 
            - price_c[t] * efficiency * model.charge_c[t].value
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
        ],
        'curtail_renewable' : [model.curtail_renewable[t].value for t in timesteps]
    })
    output_df.to_excel('VentolinesWMW_output.xlsx', index=False)

if __name__ == '__main__':
    print("Starting server...")
    os.environ['GRB_LICENSE_FILE'] = 'C:\\Users\\bonnebogaert\\Desktop\\Projects\\CablePoolingCongestieBatterij\\Code Bonne\\CablePoolingApp\\flask-server\\gurobi.lic'
    
    app.run(debug=True)