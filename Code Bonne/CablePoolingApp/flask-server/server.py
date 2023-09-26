import requests, json, os, uuid, threading
import pandas as pd

from flask import Flask, jsonify, request
from flask_cors import CORS
from Computation import Computation
from Utils import get_data_size
from model.responseModel import responseModel
from datetime import datetime, timedelta

app = Flask(__name__)
CORS(app)

results = {}
task_statuses = {}
computations = {}
run_status = {}

BASE_URL_VOLUMEC = 'https://idcons.gopacs-services.eu/public/'
ENDPOINT_VOLUMEC = 'announcements?page={page}&size=100'

BASE_URL_PRICEC = 'https://idcons.gopacs-services.eu/expenses'

headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
}

def create_sheet_for_year(target_year, volumeC, priceC):
    # Create all quarters for the year
    start_time_for_year = datetime(int(target_year), 1, 1)
    quarter_timings = [start_time_for_year + timedelta(minutes=15 * i) for i in range(4 * 24 * 365)]

    # Create an empty DataFrame with the quarter timings
    df = pd.DataFrame({
        'Quarter Time': quarter_timings,
        'Volume': [None] * len(quarter_timings),  # Initialize with None or NaN
        'Price': [None] * len(quarter_timings), 
        'Message': [None] * len(quarter_timings),
        'Area Buy Orders': [None] * len(quarter_timings),
        'Area Sell Orders': [None] * len(quarter_timings),
        'announcementState': [None] * len(quarter_timings),
        'organisationName': [None] * len(quarter_timings),
        'complianceType': [None] * len(quarter_timings),
        'type': [None] * len(quarter_timings),
    })

    for item in reversed(volumeC): #read backwards so the newer items override the older ones
        problem_period = item.get('problemPeriod', {})
        remaining_problem_profile = [-value for value in item.get('remainingProblemProfileInMW', [])]

        if problem_period and remaining_problem_profile:
            start_time = datetime.utcfromtimestamp(problem_period['startTime'] / 1000)
            end_time = datetime.utcfromtimestamp(problem_period['endTime'] / 1000)
            month = start_time.month
            corresponding_price = priceC[month - 1]

            # Find the indices in the DataFrame for the start and end time
            start_index = int(((start_time - start_time_for_year).total_seconds() // (15 * 60)) + 4)
            end_index = int(((end_time - start_time_for_year).total_seconds() // (15 * 60)) + 4)

            # Ensure indices don't exceed DataFrame boundaries
            start_index = min(max(0, start_index), len(df) - 1)
            end_index = min(max(0, end_index), len(df))

            # Debug problematic indices
            if end_index > len(df) or start_index < 0 or start_index > len(df) - 1:
                print(f"Problematic indices detected! Start time: {start_time}, End time: {end_time}, Calculated indices: {start_index} to {end_index}")
                continue

            # Fill in the values
            df.iloc[start_index:end_index, 1] = remaining_problem_profile
            df.iloc[start_index:end_index, 2] = corresponding_price
            df.iloc[start_index, 3:10] = [
                item.get('message', {}),
                item.get('requestAreaDescriptionBuyOrders', {}),
                item.get('requestAreaDescriptionSellOrders', {}),
                item.get('announcementState', {}),
                item.get('organisationName', {}),
                item.get('complianceType', {}),
                item.get('type', {})
            ]
    
    # save to xlsx
    # try catch for permission denied error
    try:        
        #df.to_excel(f"Code Bonne/CablePoolingApp/flask-server/output/quarter_data_{target_year}.xlsx", index=False)  
        return df.to_dict(orient='list')
    except PermissionError:
        print("Permission denied error, file is open in Excel, cannot save!")
        return None

def fetch_volumec(target_year):
    all_data = []
    page = 0

    while True:
        response = requests.get(BASE_URL_VOLUMEC + ENDPOINT_VOLUMEC.format(page=page), headers=headers, timeout=10)
        
        if response.status_code != 200:
            print(f"Failed to fetch data for page {page} with status code: {response.status_code}")
            print(f"Response content: {response.text}")  # Print the actual content
            break
                
        try:
            data_json = response.json()
            content = data_json.get('content', [])
            
            # Filter only for the required year
            filtered_content = []  # Use a temporary list to store content matching the target year
            
            for item in content:
                problem_period = item.get('problemPeriod', {})
                
                if problem_period: #bottom content are free requests, no problem period, is null
                    end_time = datetime.utcfromtimestamp(problem_period.get('endTime', 0) / 1000).year
                                        
                    if int(end_time) == int(target_year):
                        filtered_content.append(item)  # Add the item to the temporary list
            
            all_data.extend(filtered_content)  # Extend all_data with the filtered content
            
        except json.JSONDecodeError:
            print(f"Failed to decode JSON for page {page}. Response content: {response.text}")
            break  
                
        if data_json.get('last', True):  # Default to True in case 'last' key doesn't exist       
            break    
        
        page += 1
            
    return all_data

def fetch_pricec(target_year):
    pricePerMonth = []

    response = requests.get(BASE_URL_PRICEC, headers=headers, timeout=20)
    
    if response.status_code != 200:
        print(f"Failed to fetch data with status code: {response.status_code}")
        print(f"Response content: {response.text}")
    else:    
        try:
            data_json = response.json()
            expenses = data_json.get('expenses', [])
            
            for item in expenses:
                expensesPerOrganisation = item.get('expensesPerOrganisation', {})
                volumesPerOrganisation = item.get('volumesPerOrganisation', {})
                yearData = item.get('year', 0)
                
                if int(yearData) == int(target_year):                
                    totalExpenses = sum(expensesPerOrganisation.values())  # Simplified
                    totalVolumes = sum(volumesPerOrganisation.values())  # Simplified
                    
                    pricePerMonth.append(totalExpenses / totalVolumes)            
        except requests.exceptions.Timeout:
            print("The request timed out")
        except json.JSONDecodeError:
            print(f"Failed to decode JSON. Response content: {response.text}")
        except Exception as e:  # Catch other possible exceptions
            print(f"An error occurred: {e}")
        
    #FIXME: the actual one is missing may and is not matching the one from jaap
    print("Price per month, fetched", pricePerMonth)
    pricePerMonth = [351.44, 306.06, 435.53, -4.09, 421, 555.25, 773.4, 1182.65, 860.44, 473.77, -39.05, 581.79 ]
    return pricePerMonth

@app.route('/cablepooling/scrape/<year>', methods=['GET'])
def scrape_data(year):
    print("Scraping GOPACS data for year", year)

    try:
        volumec = fetch_volumec(year)
        pricec = fetch_pricec(year)
        
        if volumec and pricec:
            print("Successfully retrieved congestion data for year", year)
            # Saving data to JSON file
            #with open(f"Code Bonne/CablePoolingApp/flask-server/output/volumec_{year}.json", 'w', encoding='utf-8') as file:
            #    json.dump(volumec, file, ensure_ascii=False, indent=4)
                            
            print("Price c", pricec)
            
            # Call the function
            gopacs = create_sheet_for_year(year, volumec, pricec)  # fetched_data should be your fetched data list
            
            return jsonify({
                "state": "SUCCESS",
                "gopacs": gopacs,
                "message": f"Data for year {year} saved successfully!"
            })
        else:
            return jsonify({
                "state": "ERROR",
                "message": "Failed to retrieve data."
            }), 500

    except requests.RequestException as e:
        print("Error during request: %s", str(e))
        return jsonify({
            "state": "ERROR",
            "message": "Failed due to network error."
        }), 500  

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
    charge_cost = safe_float_convert(data.get('charge_cost'))
    discharge_cost = safe_float_convert(data.get('discharge_cost'))
    curtailment_cost = safe_float_convert(data.get('curtailment_cost'))
    KWcontract_costs = safe_float_convert(data.get('kwcontract_costs'))
    KWmax_costs = safe_float_convert(data.get('kwmax_costs'))
    
    Bess_value = safe_float_convert(data.get('bess_cvalue'))
    solver = data.get('solver')
    scenarios = data.get('scenarios')
    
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
            curtailment_cost, weekly_intervals_int, weekly_intervals_count, KWcontract_costs, KWmax_costs, scenarios)
        
        if solver_results is not None:
            export_results(modelConstrained, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, efficiency, charge_cost, discharge_cost, curtailment_cost)
            
            result = responseModel(solver_results[0], modelConstrained[0], timesteps, efficiency, data, charge_cost, discharge_cost, curtailment_cost, price_c, price_i_charge, price_i_discharge,volume_c)
            results[task_id] = result.to_dict()
            
            #results_list = []
            
            #for solver_result, model_constrained in zip(solver_results, modelConstrained):
            #    result = responseModel(solver_result, model_constrained, timesteps, efficiency, data, charge_cost, discharge_cost, curtailment_cost, price_c, price_i_charge, price_i_discharge,volume_c)
            #    results_list.append(result.to_dict())
                
            #results[task_id] = results_list
            task_statuses[task_id] = "COMPLETED"
            
            print("Task ID", task_id, "completed.")
        elif task_statuses[task_id] != "STOPPED":
            print("Task ID", task_id, "FAILURE.")
            task_statuses[task_id] = "FAILURE"
    else:
        print("Something is null")
        print("Task ID", task_id, "FAILURE.")
        task_statuses[task_id] = "FAILURE"
    
@app.route('/cablepooling/compute_model', methods=['POST'])
def compute_model():
    print("API-POST: /compute_model")
    data = request.json
    task_id = str(uuid.uuid4())  # Generate a unique task ID
    print("Generated Task ID:", task_id)
    task_statuses[task_id] = "PENDING"  # Set the initial status as pending
    thread = threading.Thread(target=threaded_compute_task, args=(task_id, data))
    thread.start()
    return jsonify({"task_id": task_id}), 202

@app.route('/cablepooling/compute_status/<task_id>', methods=['GET'])
def compute_status(task_id):    
    if task_id in results:
        print("send result")
        result_data = results[task_id]
        result_data["status"] = "SUCCESS"
        data_size_str = get_data_size(result_data)
        result_data["size"] = data_size_str
        
        return jsonify(result_data)
    elif task_id in task_statuses:
        status = task_statuses[task_id]
        if status == "PENDING":
            comp = computations.get(task_id)
            if comp is not None:
                run_status_value  = comp.get_run_status()
                if run_status_value  is not None:
                    run_status[task_id] = run_status_value
                    return jsonify({"status": "PENDING", "run_status": run_status_value})
                else:
                    return jsonify({"status": "PENDING", "run_status": "Unknown"})
            else:
                return jsonify({"status": "Computation object is None"})
        elif status == "FAILURE":
            return jsonify({"status": "FAILURE"})
        elif status == "STOPPED":
            return jsonify({"status": "STOPPED"})
    else:
        return jsonify({"status": "task not found"}), 404

@app.route('/cablepooling/get_state', methods=['GET'])
def get_state():
    return jsonify({"state": "running"})

#Temporary API for testing UI, with last results
@app.route('/cablepooling/get_last_results', methods=['GET'])
def get_last_results():
    # Check if there are results
    if results:
        last_task_id = list(results.keys())[-1]
        last_result = results[last_task_id]
        return jsonify(last_result)
    else:
        return jsonify({"error": "No results available"})

@app.route('/cablepooling/compute_model/stop/<task_id>', methods=['POST'])
def stop_compute_model(task_id):
    comp = computations.get(task_id)
    if comp is not None:
        print("Stopping computation for task ID: ", task_id)
        comp.stop()
        task_statuses[task_id] = "STOPPED"
    else:
        print("Computation object is None")
    
    return jsonify({"status": "STOPPED"}), 202

def create_output_df(model, timesteps, price_c, volume_c, price_i_charge, price_i_discharge, charge_cost, discharge_cost, curtailment_cost, efficiency):
    # Your DataFrame creation code here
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
        'curtail_renewable' : [model.curtail_renewable[t].value for t in timesteps],
        'charge_peak': [model.grid_max_charge_peak[t].value if t in model.grid_max_charge_peak else None for t in timesteps],
    })
    return output_df

def export_results(modelConstrained, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, efficiency, charge_cost, discharge_cost, curtailment_cost):
    # Export results to Excel file    
    # Initialize Excel writer
    try:
        with pd.ExcelWriter('Code Bonne/CablePoolingApp/flask-server/output/VentolinesWMW_output.xlsx') as writer:
            # Loop over your scenarios and models
            for idx, model in enumerate(modelConstrained):
                output_df = create_output_df(
                    model, timesteps, price_c, volume_c, price_i_charge, price_i_discharge, 
                    charge_cost, discharge_cost, curtailment_cost, efficiency)
                
                if idx == 0:
                    output_df.to_excel(writer, sheet_name='Main', index=False)
                else:    
                    output_df.to_excel(writer, sheet_name=f'Scenario_{idx}', index=False)
    except Exception as e:
        print("An error occurred while exporting results to Excel:", e)    

if __name__ == '__main__':
    print("Starting server...")
    #FIXME: local file
    os.environ['GRB_LICENSE_FILE'] = 'C:\\Users\\bonnebogaert\\Desktop\\Projects\\CablePoolingCongestieBatterij\\Code Bonne\\CablePoolingApp\\flask-server\\gurobi.lic'
    
    app.run(debug=True)