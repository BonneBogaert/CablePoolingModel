from flask import Flask, jsonify, request
from flask_cors import CORS
from Computation import Computation
import threading
import uuid

#double click start_services.bat to start server

app = Flask(__name__)
CORS(app)

results = {}
task_statuses = {}

def threaded_compute_task(task_id, data):
    print("Starting computation for task ID: ", task_id)
    
    timesteps = [int(step) for step in data.get('timesteps', [])]
    print("timesteps: ", timesteps)
    price_i_charge = [float(val) for val in data.get('priceICharge', [])]
    price_i_discharge = [float(val) for val in data.get('priceIDischarge', [])]
    price_c = [float(val) for val in data.get('priceC', [])]
    volume_c = [float(val) for val in data.get('volumeC', [])]
    renewable_generation = [float(val) for val in data.get('renewableGeneration', [])]
    
    weekly_intervals = data.get('weeklyIntervals')  # Leave as is if it's not a numeric value
    weekly_intervals_count = int(data.get('weeklyIntervalsCount'))  # Convert to integer if it's an integer value
    
    efficiency = float(data.get('efficiency'))  # Convert to float if it's a floating-point value
    charge_rate = float(data.get('charge_rate'))  # Convert to float if it's a floating-point value
    discharge_rate = float(data.get('discharge_rate'))  # Convert to float if it's a floating-point value
    Bess_value = float(data.get('bess_cvalue'))  # Convert to float if it's a floating-point value
    charge_cost = float(data.get('charge_cost'))  # Convert to float if it's a floating-point value
    discharge_cost = float(data.get('discharge_cost'))  # Convert to float if it's a floating-point value
    curtailment_cost = float(data.get('curtailment_cost'))  # Convert to float if it's a floating-point value    
    KWcontract_costs = float(data.get('kwcontract_costs'))  # Convert to float if it's a floating-point value
    KWmax_costs = float(data.get('KWmax_costs'))  # Convert to float if it's a floating-point value
        
    comp = Computation()
    solver_results, modelConstrained = comp.start_computation(
        timesteps, price_i_charge, price_i_discharge, price_c, volume_c, renewable_generation, 
        efficiency, charge_rate, discharge_rate, Bess_value, charge_cost, discharge_cost, 
        curtailment_cost, weekly_intervals, weekly_intervals_count, KWcontract_costs, KWmax_costs
    )    
    
    result_data = {
        "solver_results": solver_results.to_dict(),
        "modelConstrained": modelConstrained.to_dict()
    }
    results[task_id] = result_data
    task_statuses[task_id] = "completed"
    print("Task ID", task_id, "completed.")
    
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
    print("API-GET: /compute_status")
    if task_id in results:
        return jsonify(results[task_id])
    elif task_id in task_statuses:
        status = task_statuses[task_id]
        if status == "completed":
            return jsonify({"status": "completed"})
        elif status == "pending":
            return jsonify({"status": "pending"})
    else:
        return jsonify({"status": "task not found"}), 404

if __name__ == '__main__':
    print("Starting server...")
    app.run(debug=True)