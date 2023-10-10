import requests, json, os, uuid, threading
import pandas as pd

from flask import Flask, jsonify, request
from flask_cors import CORS
from Computation import Computation
from Utils import get_data_size, equalize_list_lengths
from model.responseModel import responseModel
from datetime import datetime, timedelta

app = Flask(__name__)
CORS(app)

results = {}
session_statuses = {}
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
            df.iloc[start_index:end_index, 1] = pd.Series(remaining_problem_profile)
            df.iloc[start_index:end_index, 2] = corresponding_price
            df.iloc[start_index, 3:10] = pd.Series([
                item.get('message', {}),
                item.get('requestAreaDescriptionBuyOrders', {}),
                item.get('requestAreaDescriptionSellOrders', {}),
                item.get('announcementState', {}),
                item.get('organisationName', {}),
                item.get('complianceType', {}),
                item.get('type', {})
            ])
    
    # save to xlsx
    # try catch for permission denied error
    try:        
        #df.to_excel(f"Code Bonne/CablePoolingApp/flask-server/output/quarter_data_{target_year}.xlsx", index=False)  
        return df.to_dict(orient='list')
    except PermissionError:
        print(">>>Permission denied error, file is open in Excel, cannot save!")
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
            print(">>>The request timed out")
        except json.JSONDecodeError:
            print(f"Failed to decode JSON. Response content: {response.text}")
        except Exception as e:  # Catch other possible exceptions
            print(f"An error occurred: {e}")
        
    #FIXME: the actual one is missing may and is not matching the one from jaap
    print(">>>Price per month, fetched", pricePerMonth)
    pricePerMonth = [351.44, 306.06, 435.53, -4.09, 421, 555.25, 773.4, 1182.65, 860.44, 473.77, -39.05, 581.79 ]
    return pricePerMonth

@app.route('/cablepooling/scrape/<year>', methods=['GET'])
def scrape_data(year):
    print(">>>Scraping GOPACS data for year", year)

    try:
        volumec = fetch_volumec(year)
        pricec = fetch_pricec(year)
        
        if volumec and pricec:
            print(">>>Successfully retrieved congestion data for year", year)
            # Saving data to JSON file
            #with open(f"Code Bonne/CablePoolingApp/flask-server/output/volumec_{year}.json", 'w', encoding='utf-8') as file:
            #    json.dump(volumec, file, ensure_ascii=False, indent=4)
                            
            print(">>>Price c", pricec)
            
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
        print(">>>Error during request: %s", str(e))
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
            #check if cleaned_vaue contains a dot, then float else int
            if "." in cleaned_value:
                f_val = float(cleaned_value)
            else:
                f_val = int(cleaned_value)
            return int(f_val) if return_int and f_val == int(f_val) else f_val
        except ValueError:
            pass  # Handle below

    return None

def threaded_compute_session(task_ids, session_id, data):
    print(">>>Starting computation for Session ID: ", session_id)
    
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
    power_output = safe_float_convert(data.get('power_output'))  
    charge_cost = safe_float_convert(data.get('charge_cost'))
    discharge_cost = safe_float_convert(data.get('discharge_cost'))
    curtailment_cost = safe_float_convert(data.get('curtailment_cost'))
    KWcontract_costs = safe_float_convert(data.get('kwcontract_costs'))
    KWmax_costs = safe_float_convert(data.get('kwmax_costs'))
    fixedcharge = safe_float_convert(data.get('fixedcharge'))
    
    net_connection = safe_float_convert(data.get('net_connection'))
    
    Bess_value = safe_float_convert(data.get('bess_cvalue'))
    solver = data.get('solver')
    scenarios = data.get('scenarios')
    yearDataset = data.get('yearDataset')
    
    # Checking single values for None
    single_values_to_check = {
        'efficiency': efficiency,
        'power_output': power_output,
        'Bess_value': Bess_value,
        'charge_cost': charge_cost,
        'discharge_cost': discharge_cost,
        'curtailment_cost': curtailment_cost,
        'KWcontract_costs': KWcontract_costs,
        'KWmax_costs': KWmax_costs,
        'fixedcharge': fixedcharge,	
        'net_connection': net_connection,
        'solver': solver,
        'yearDataset': yearDataset
    }
    
    for name, single_val in single_values_to_check.items():
        if single_val is None:
            print(f"{name} is None.")
            success = 0
    
    if success == 1:
        results[session_id] = {}
        computations[session_id] = {}
        result = {}
                
        for task_id in task_ids: #loop all the scenarios and the main computation
            comp = Computation() #Create a new computation object
                                            
            computations[session_id][task_id] = comp #Store the computation object for each task ID in the Session ID     
            #Get the test scenario if any
            testScenario = None
            
            label = yearDataset
            if task_id != task_ids[0]:
                testScenario = scenarios[task_ids.index(task_id) - 1]
                label = testScenario.get('label')
            else :
                #check if length is longer than 1
                if len(task_ids) > 1:
                    #if length is longer than 1
                    id = scenarios[0].get('id')
                    if id == 88:
                        label = str(power_output) + " MW"
                    elif id == 77:
                        label = efficiency

            finalKWMax_cost = KWmax_costs
            finalKWContract_cost = KWcontract_costs
            finalFixedCharge = fixedcharge
            finalEfficiency = efficiency
            finalPowerOutput = power_output
            finalSliderValue = Bess_value
                   
            try:
                if testScenario is not None and 'id' in testScenario:
                    if testScenario['id'] == 99:
                        if ('kwmax' in testScenario and 'kwcontract' in testScenario and 
                                    testScenario['kwmax'] is not None and testScenario['kwcontract'] is not None and
                                    'fixedcharge' in testScenario and testScenario['fixedcharge'] is not None):
                            finalKWMax_cost = float(testScenario['kwmax'])
                            finalKWContract_cost = float(testScenario['kwcontract'])
                            finalFixedCharge = float(testScenario['fixedcharge'])
                            
                    elif testScenario['id'] == 88:
                        if 'power_output' in testScenario and testScenario['power_output'] is not None and 'slider_value' in testScenario and testScenario['slider_value'] is not None:
                            finalPowerOutput = float(testScenario['power_output'])
                            finalSliderValue = float(testScenario['slider_value'])               
                            
                    elif testScenario['id'] == 77:
                        if 'efficiency' in testScenario and testScenario['efficiency'] is not None:
                            finalEfficiency = float(testScenario['efficiency'])
            except ValueError as e:
                print(f"Exception: {e}")
                return None
                                    
            try: 
                computation_results = comp.start_computation(
                    solver, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, renewable_generation, 
                    finalEfficiency, finalPowerOutput, finalSliderValue, charge_cost, discharge_cost, 
                    curtailment_cost, weekly_intervals_int, weekly_intervals_count, finalKWContract_cost, finalKWMax_cost, finalFixedCharge, net_connection, task_id)
                
                if computation_results is None:
                    print(">>> start_computation returned None")
                    continue
                else:
                    solver_results, modelConstrained = computation_results
                    
                    if solver_results is None:
                        print(">>> solver_results is None")
                        
                        result["status"] = "FAILURE"      
                        results[session_id][task_id] = result           
                        
                        continue
            except Exception as e:
                    print(">>>Error in task: ", task_id)
                    print(e)
                    continue
                              
            try:
                result_object = responseModel(solver_results, modelConstrained, timesteps, finalEfficiency, data, 
                                              charge_cost, discharge_cost, curtailment_cost, price_c, price_i_charge, price_i_discharge, 
                                              volume_c, label, finalKWContract_cost, finalKWMax_cost, finalFixedCharge, weekly_intervals_count)
            
                if result_object is not None:
                    result = result_object.to_dict()
                    result["status"] = "COMPLETED"
                    
                    if task_id == task_ids[0]:
                        result["case"] = "MAIN"
                    else:
                        result["case"] = "SCENARIO"
                                        
                    results[session_id][task_id] = result  
            except Exception as e:
                print(e)
                result["status"] = "FAILURE"      
                results[session_id][task_id] = result
           
        #Check if all the results are filled - there are as many resuls filled/completed as there are taskIds        
        if len(results.get(session_id, {})) == len(task_ids):
            session_statuses[session_id] = "COMPLETED"
            print(">>>Session ID", session_id, "COMPLETED.")
        elif session_statuses[session_id] != "STOPPED":
            print(">>>Session ID", session_id, "FAILURE.")
            session_statuses[session_id] = "FAILURE"
    else:
        print(">>>Something is null")
        print(">>>Session ID", session_id, "FAILURE.")
        session_statuses[session_id] = "FAILURE"
    
@app.route('/cablepooling/compute_model', methods=['POST'])
def compute_model():
    print(">>>API-POST: /compute_model")
    data = request.json #Get the input data from the front end
    session_id = str(uuid.uuid4())  # Generate a unique session ID for your device
    print(">>>Generated Session ID:", session_id)
    if data is not None:
        scenarios = data.get('scenarios') # get the scenarios, if any
    
        # Generate a unique task ID for each scenario + always 1 for the main computation
        task_ids = [str(uuid.uuid4())]    
        if scenarios is not None and len(scenarios) > 0:
            newTaskIDs = [str(uuid.uuid4()) for _ in range(len(scenarios))]
            task_ids += newTaskIDs
        
        print(">>>Generated Task IDs:", task_ids)
                
        session_statuses[session_id] = "PENDING"  # Set the initial status as pending for your device
        
        # Start a new thread for the computation, not on UI thread
        thread = threading.Thread(target=threaded_compute_session, args=(task_ids, session_id, data))
        thread.start()
        
        return jsonify({"session_id": session_id, "task_ids": task_ids}), 202
    return jsonify({"error": "No data received"}), 400

@app.route('/cablepooling/compute_status/<session_id>', methods=['GET'])
def compute_status(session_id):     
    if session_id in session_statuses:
        status = session_statuses[session_id]
        
        #Loop over the computations and check the status
        if session_id in computations:
            for task_id, comp in reversed(computations[session_id].items()):
                #If there is an Id in the results, it needs to be send and change the status to Sent
                if len(results.get(session_id, {})) > 0 and task_id in results[session_id] and results[session_id][task_id]["status"] == "COMPLETED":     
                    print(">>>Sending result for task ID: ", task_id)
                    results[session_id][task_id]["status"] = "SENT"  
                    results[session_id][task_id]["taskID"] = task_id
                    
                    result = results[session_id][task_id]
                    data_size = get_data_size(result)
                    result["size"] = data_size
                    return jsonify(result)
        
        if status == "COMPLETED":
            return jsonify({"status": "COMPLETED"})
        elif status == "PENDING":
            if session_id in computations:
                for idx, (task_id, comp) in enumerate(reversed(computations[session_id].items())):
                    if comp is not None:
                        run_status_value = comp.get_run_status()
                        if run_status_value is not None:
                            #Check if there are more than 1 computations for this session:
                            
                            prefix_status = ""
                            if len(computations[session_id]) > 1:
                                prefix_status = f"Scenario {idx} - "
                            
                            run_status[session_id] = prefix_status + run_status_value
                            return jsonify({"status": "PENDING", "run_status": run_status_value})                        
                        return jsonify({"status": "PENDING"})                    
                    return jsonify({"status": "Computation object is None"})            
            return jsonify({"status": "PENDING"})    
        elif status == "FAILURE":
            return jsonify({"status": "FAILURE"})
        elif status == "STOPPED":
            return jsonify({"status": "STOPPED"})    
    return jsonify({"status": "session not found"}), 404

@app.route('/cablepooling/get_state', methods=['GET'])
def get_state():
    return jsonify({"state": "running"})

#Temporary API for testing UI, with last results
@app.route('/cablepooling/get_last_results', methods=['GET'])
def get_last_results():
    # Check if there are results
    if results:
        last_result = list(results.values())[-1]
        return jsonify(last_result)
    else:
        return jsonify({"error": "No results available"})

@app.route('/cablepooling/compute_model/stop/<session_id>', methods=['POST'])
def stop_compute_model(session_id):
    for task_id, comp in computations[session_id].items():
        if comp is not None:
            print(f">>>Stopping computation for session ID: {session_id}, task ID: {task_id}")
            comp.stop()
            session_statuses[session_id] = "STOPPED"
        else:
            print(">>>Computation object is None")
        
    return jsonify({"status": "STOPPED"}), 202

def create_output_df(model):   
    try:
        # Your DataFrame creation code here
        max_length = len(model['timesteps'])  # Since model.timesteps has the longest length
        # Equalize list lengths
        model = equalize_list_lengths(model, max_length)
        
        output_df = pd.DataFrame(model)
        
        return output_df
    except Exception as e:
        print(f"Exception while creating DataFrame: {e}")
        
    return None

def export_results(results):
    # Export results to Excel file    
    
    if not results:
        print(">>>No results to export to Excel.")
        return 
        
    # Initialize Excel writer
    try:
        with pd.ExcelWriter('Code Bonne/CablePoolingApp/flask-server/output/VentolinesWMW_output.xlsx') as writer:
            sheet_count = 0
            # Loop over your scenarios and models
            for idx, (task_id, result) in enumerate(results.items()):           

                model = result.model_variables
                if model:
                    output_df = create_output_df(model)                                        
                    
                    sheet_name = 'Main' if idx == 0 else f'Scenario {idx}'
                    if output_df is not None:
                        output_df.to_excel(writer, sheet_name=sheet_name, index=False)
                        sheet_count += 1
                else:
                    print(f">>>No model variables for task_id: {task_id}")
                    
            if sheet_count == 0:
                # Create an empty DataFrame and a default sheet
                pd.DataFrame().to_excel(writer, sheet_name='Default')
    except Exception as e:
        print(">>>An error occurred while exporting results to Excel:", e)

if __name__ == '__main__':
    print(">>>Starting server...")
    #FIXME: local file
    os.environ['GRB_LICENSE_FILE'] = 'C:\\Users\\bonnebogaert\\Desktop\\Projects\\CablePoolingCongestieBatterij\\Code Bonne\\CablePoolingApp\\server\\gurobi.lic'
    #os.environ['GRB_LICENSE_FILE'] = 'D:\\OneDrive\\Bureaublad\\project\\CablePoolingCongestieBatterij\\Code Bonne\\CablePoolingApp\\server\\gurobi_home.lic'
    
    app.run(debug=True)
    
    