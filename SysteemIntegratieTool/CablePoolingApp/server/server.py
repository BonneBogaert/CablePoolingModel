import traceback
from concurrent.futures import ProcessPoolExecutor, as_completed
from datetime import datetime, timedelta
from tracemalloc import stop
from model.responseModel import responseModel
from Utils import get_data_size, safe_float_convert, create_output_df
from Computation import Computation
from flask_cors import CORS
from flask import Flask, jsonify, request
import requests
import json
import os
import uuid
import pandas as pd
from States import States
from threading import Thread
import numpy as np
from multiprocessing import Manager

app = Flask(__name__)
CORS()

results = {}
session_statuses = {}
running_futures = {}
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
    quarter_timings = [start_time_for_year +
                       timedelta(minutes=15 * i) for i in range(4 * 24 * 365)]

    # Create an empty DataFrame with the quarter timings
    df = pd.DataFrame({
        'Quarter Time': quarter_timings,
        'Volume_C': [None] * len(quarter_timings),
        'Price_C': [None] * len(quarter_timings),
        'Message': [None] * len(quarter_timings),
        'Area Buy Orders': [None] * len(quarter_timings),
        'Area Sell Orders': [None] * len(quarter_timings),
        'announcementState': [None] * len(quarter_timings),
        'organisationName': [None] * len(quarter_timings),
        'complianceType': [None] * len(quarter_timings),
        'type': [None] * len(quarter_timings),
    })

    # read backwards so the newer items override the older ones
    for item in reversed(volumeC):
        problem_period = item.get('problemPeriod', {})
        remaining_problem_profile = [
            -value for value in item.get('remainingProblemProfileInMW', [])]

        if problem_period and remaining_problem_profile:
            start_time = datetime.utcfromtimestamp(
                problem_period['startTime'] / 1000)
            end_time = datetime.utcfromtimestamp(
                problem_period['endTime'] / 1000)
            month = start_time.month
            corresponding_price = priceC[month - 1]

            # Find the indices in the DataFrame for the start and end time
            start_index = int(
                ((start_time - start_time_for_year).total_seconds() / (15 * 60)) + 4)
            end_index = int(
                ((end_time - start_time_for_year).total_seconds() / (15 * 60)) + 4)

            # Ensure indices don't exceed DataFrame boundaries
            start_index = min(max(0, start_index), len(df) - 1)
            end_index = min(max(0, end_index), len(df))

            # Debug problematic indices
            if end_index > len(df) or start_index < 0 or start_index > len(df) - 1:
                print(
                    f"Problematic indices detected! Start time: {start_time}, End time: {end_time}, Calculated indices: {start_index} to {end_index}")
                continue

            # Fill in the values
            df.iloc[start_index:end_index, 1] = pd.Series(
                remaining_problem_profile)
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
        df.to_excel(
            f"Code Bonne/CablePoolingApp/server/market_data/Congestion_{target_year}.xlsx", index=False)
        return df.to_dict(orient='list')
    except PermissionError:
        print(">>>Permission denied error, file is open in Excel, cannot save!")
        return None


def fetch_volumec(target_year):
    all_data = []
    page = 0

    while True:
        response = requests.get(
            BASE_URL_VOLUMEC + ENDPOINT_VOLUMEC.format(page=page), headers=headers, timeout=10)

        if response.status_code != 200:
            print(
                f"Failed to fetch data for page {page} with status code: {response.status_code}")
            # Print the actual content
            print(f"Response content: {response.text}")
            break

        try:
            data_json = response.json()
            content = data_json.get('content', [])

            # Filter only for the required year
            filtered_content = []  # Use a temporary list to store content matching the target year

            for item in content:
                problem_period = item.get('problemPeriod', {})

                if problem_period:  # bottom content are free requests, no problem period, is null
                    end_time = datetime.utcfromtimestamp(
                        problem_period.get('endTime', 0) / 1000).year

                    if int(end_time) == int(target_year):
                        # Add the item to the temporary list
                        filtered_content.append(item)

            # Extend all_data with the filtered content
            all_data.extend(filtered_content)

        except json.JSONDecodeError:
            print(
                f"Failed to decode JSON for page {page}. Response content: {response.text}")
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
                expensesPerOrganisation = item.get(
                    'expensesPerOrganisation', {})
                volumesPerOrganisation = item.get('volumesPerOrganisation', {})
                yearData = item.get('year', 0)

                if int(yearData) == int(target_year):
                    totalExpenses = sum(
                        expensesPerOrganisation.values(), 0)  # Simplified
                    totalVolumes = sum(
                        volumesPerOrganisation.values(), 0)  # Simplified

                    pricePerMonth.append(totalExpenses / totalVolumes)
        except requests.exceptions.Timeout:
            print(">>>The request timed out")
        except json.JSONDecodeError:
            print(f"Failed to decode JSON. Response content: {response.text}")
        except Exception as e:  # Catch other possible exceptions
            print(f"An error occurred: {e}")

    # FIXME: the actual one is missing may and is not matching the one from jaap
    print(">>>Price per month, fetched", pricePerMonth)
    # Jaap prices
    # pricePerMonth = [351.44, 306.06, 435.53, -4.09, 421, 555.25, 773.4, 1182.65, 860.44, 473.77, -39.05, 581.79]
    return pricePerMonth


def clean_and_extract_data(df, field, key):
    flat_list = []

    try:
        # Replace unwanted characters and convert to float
        df[key] = df[key].astype(str).str.replace("€", "").str.replace(
            ",", ".").str.replace(" ", "").str.strip()
        df[key] = pd.to_numeric(df[key], errors='coerce')

        # Group by 'field' and convert each group to a list
        grouped = df.groupby(field)[key].apply(list)

        # Flatten the list of lists into a single list
        for sublist in grouped:
            flat_list.extend(sublist)

        return flat_list

    except KeyError as e:
        print(f"KeyError: {e} not found in DataFrame")
        return []


@app.route('/cablepooling/fetch/imbalance/<year>', methods=['GET'])
def scrape_imbalance_data(year):
    print(">>>Getting Imbalance data for year", year)

    if int(year) == datetime.now().year:
        print(">>>Cannot yet fetch automatically for current year")

        return jsonify({
            "state": States.ERROR.serialize(),
            "message": "Failed"
        }), 500
    else:
        try:
            print(">>>Data saved, sending data from file")
            market_data_folder = os.path.join(os.path.dirname(
                os.path.abspath(__file__)), 'market_data')
            congestion_filepath = os.path.join(
                market_data_folder, f"Imbalance_{year}.xlsx")
            df = pd.read_excel(congestion_filepath, engine='openpyxl')
            df['Time'] = df['Time'].astype('int64')/10**9

            df = df.replace({np.nan: None})

            imbalance = df.to_dict(orient='list')

            return jsonify({
                "state": States.SUCCESS.serialize(),
                "imbalance": imbalance,
                "message": f"Data for year {year} saved successfully!"
            }), 200
        except Exception as e:
            print(e)
            return jsonify({
                "state": States.ERROR.serialize(),
                "message": "Cannot find data for the selected year."
            }), 500


@app.route('/cablepooling/fetch/congestion/<year>', methods=['GET'])
def scrape_congestion_data(year):
    print(">>>Getting Congestion data for year", year)

    # Fetch data from sheet file

    # Construct the path to the 'market_data' folder
    market_data_folder = os.path.join(os.path.dirname(
        os.path.abspath(__file__)), 'market_data')
    congestion_filepath = os.path.join(
        market_data_folder, f"Congestion_{year}.xlsx")

    # Check if year is current year
    if int(year) == datetime.now().year or not os.path.exists(congestion_filepath):
        try:
            print(">>>Fetching data from GOPACS API")
            volumec = fetch_volumec(year)
            pricec = fetch_pricec(year)

            if volumec and pricec:
                print(">>>Successfully retrieved congestion data for year", year)
                # Saving data to JSON file
                # with open(f"Code Bonne/CablePoolingApp/flask-server/output/volumec_{year}.json", 'w', encoding='utf-8') as file:
                #    json.dump(volumec, file, ensure_ascii=False, indent=4)

                # Call the function
                # fetched_data should be your fetched data list
                congestion = create_sheet_for_year(year, volumec, pricec)

                return jsonify({
                    "state": States.SUCCESS.serialize(),
                    "congestion": congestion,
                    "message": f"Data for year {year} saved successfully!"
                }), 200
        except requests.RequestException as e:
            print(">>>Error during request: %s", str(e))
            return jsonify({
                "state": States.ERROR.serialize(),
                "message": "Failed due to network error."
            }), 500

    else:
        try:
            print(">>>Data saved, sending data from file")
            # Fetch data from sheet file

            df = pd.read_excel(congestion_filepath, engine='openpyxl')
            df = df.replace({np.nan: None})

            congestion = df.to_dict(orient='list')

            return jsonify({
                "state": States.SUCCESS.serialize(),
                "congestion": congestion,
                "message": f"Data for year {year} saved successfully!"
            }), 200
        except Exception as e:
            print(" >>>Error during request: %s", str(e))
            print(e)
            return jsonify({
                "state": States.ERROR.serialize(),
                "message": "Cannot find data for the selected year."
            }), 500
    return jsonify({
        "state": States.ERROR.serialize(),
        "message": "Failed to fetch data."
    }), 500


def single_scenario_computation(stop_event, computations, task_id, session_id, label_scenario, efficiency, power_output, bess_ratio, transportCostType, fixedkWcontract, kWfixedvalue, kWmaxweighted,
                                charge_cost, discharge_cost, curtailment_cost, KWcontract_costs, KWmax_costs,
                                vastrecht, grid_connection, tot_cycles, yearDataset, solver, windSolarChecked,
                                imbalanceCongestionChecked, timesteps, price_i_take, price_i_feed, time_series, price_c, volume_c,
                                renewable_generation, solar_generation, wind_generation, weekly_intervals_int, weekly_intervals_count, monthly_intervals_int, monthly_intervals_count, session_label, tckWh_cost):
    print(">>>Starting computation for Task ID: ", task_id)

    if stop_event.is_set():
        print(f">>>Cancellation requested for session ID: {session_id}")
        return {"status": States.STOPPED.serialize()}

    comp = Computation()  # Create a new computation object

    result = {}
    solver_results = None
    modelConstrained = None

    if session_id not in computations:
        computations[session_id] = {}

    # Store the computation object for each task ID in the Session ID
    computations[session_id][task_id] = comp

    #print("comp object", comp)
    #print("computations list, why no comp here?", computations)
    # print("computations11", computations[session_id][task_id])

    efficiency /= 100  # Convert to fit between 0 and 1

    try:
        computation_results = comp.start_computation(
            solver, timesteps, price_i_take, price_i_feed, time_series, price_c, volume_c, renewable_generation,
            solar_generation, wind_generation, windSolarChecked, imbalanceCongestionChecked, efficiency, power_output, bess_ratio, transportCostType, fixedkWcontract, kWfixedvalue, kWmaxweighted, charge_cost, discharge_cost,
            curtailment_cost, weekly_intervals_int, weekly_intervals_count, monthly_intervals_int, monthly_intervals_count, KWcontract_costs, KWmax_costs, vastrecht, grid_connection, task_id, tckWh_cost)

        if computation_results is None:
            print(">>> start_computation returned None")
            return None
        else:
            solver_results, modelConstrained = computation_results
    except Exception as e:
        print(">>>Error in task: ", task_id)
        print(e)

    if solver_results is not None and modelConstrained is not None:
        try:
            print(">>>Creating output dataframe")

            result_object = responseModel(solver_results, modelConstrained, timesteps, efficiency, charge_cost, discharge_cost, curtailment_cost,
                                          windSolarChecked, imbalanceCongestionChecked, price_c, price_i_take, price_i_feed, volume_c, KWcontract_costs, KWmax_costs, vastrecht,
                                          grid_connection, bess_ratio, transportCostType, fixedkWcontract, kWfixedvalue, kWmaxweighted, yearDataset, renewable_generation, solar_generation, 
                                          wind_generation, solver, power_output, tot_cycles, label_scenario, session_label, tckWh_cost)
            if result_object is not None:
                result = result_object.to_dict()
                result["status"] = States.COMPLETED.serialize()
            else:
                result["status"] = States.FAILURE.serialize()
        except Exception as e:
            print(e)
            result["status"] = States.FAILURE.serialize()
    else:
        print(">>> solver_results is None")

        result["status"] = States.FAILURE.serialize()

    return result


def threaded_compute_session(task_ids, session_id, data_array):
    print(">>>Starting computation for Session ID: ", session_id)

    session_label = "Run_" + os.getlogin() + "_" + \
        datetime.now().strftime("%d-%m-%Y_%H;%M;%S")

    task_data_map = list(zip(task_ids, data_array))
    tasks = []
    success = 1
    oneMWAddedForYear = []

    add1MW = False
    # check if powerOuput are different between scenarios in data_array, if so set add1MW to true
    for i in range(len(data_array)-1):
        power_output1 = data_array[i].get('power_output')
        power_output2 = data_array[i+1].get('power_output')
        if power_output1 is not None and power_output2 is not None:
            if power_output1 != power_output2:
                add1MW = True
                break

    for task_id, data in task_data_map:
        # Use list comprehension with the utility function.
        timesteps = data.get('timesteps')
        if timesteps is not None:
            timesteps = [safe_float_convert(step) for step in timesteps]
            # print("-----------------------------", len(timesteps))

        price_i_take = data.get('price_i_take')
        if price_i_take is not None:
            price_i_take = [safe_float_convert(val) for val in price_i_take]

        price_i_feed = data.get('price_i_feed')
        if price_i_feed is not None:
            price_i_feed = [safe_float_convert(val) for val in price_i_feed]

        time_series = data.get('time_series')
        time_series = pd.to_datetime(time_series, unit='s')

        price_c = data.get('price_c')
        if price_c is not None:
            price_c = [safe_float_convert(val) for val in price_c]

        volume_c = data.get('volume_c')
        if volume_c is not None:
            volume_c = [safe_float_convert(val) for val in volume_c]

        solar_generation = data.get('solar_generation')
        if solar_generation is not None:
            solar_generation = [safe_float_convert(
                val) for val in solar_generation]

        wind_generation = data.get('wind_generation')
        if wind_generation is not None:
            wind_generation = [safe_float_convert(
                val) for val in wind_generation]

        renewable_generation = data.get('renewable_generation')
        if wind_generation is not None:
            renewable_generation = [safe_float_convert(
                val) for val in renewable_generation]

        weekly_intervals = data.get('weekly_intervals_int')
        weekly_intervals_count = None
        weekly_intervals_int = None
        if weekly_intervals is not None:
            weekly_intervals_int = [
                [safe_float_convert(item) for item in sublist] for sublist in weekly_intervals]
            weekly_intervals_count = len(weekly_intervals_int)

        # For singular float values, use the utility function directly.
        efficiency = safe_float_convert(data.get('efficiency'))
        bess_ratio = safe_float_convert(data.get('bess_ratio'))
        transportCostType = data.get('transportCostType')
        fixedkWcontract = data.get('fixedkWcontract')
        kWfixedvalue = data.get('kWfixedvalue')
        kWmaxweighted = data.get('kWmaxweighted')
        tckWh_cost = data.get('tckWh_cost')

        power_output = safe_float_convert(data.get('power_output'))
        charge_cost = safe_float_convert(data.get('charge_cost'))
        discharge_cost = safe_float_convert(data.get('discharge_cost'))
        curtailment_cost = safe_float_convert(data.get('curtailment_cost'))
        KWcontract_costs = safe_float_convert(data.get('kwcontract_costs'))
        KWmax_costs = safe_float_convert(data.get('kwmax_costs'))
        vastrecht = safe_float_convert(data.get('vastrecht'))
        grid_connection = safe_float_convert(data.get('grid_connection'))
        tot_cycles = safe_float_convert(data.get('tot_cycles'))

        yearDataset = data.get('yearDataset')

        monthly_intervals_bounds = [2976, 2688, 2972, 2880, 2976, 2880, 2976, 2976, 2880, 2980, 2880, 2976]
        if yearDataset % 4 == 0:
            monthly_intervals_bounds[1] = 2784
        # Calculate cumulative sums
        cumulative_bounds = np.cumsum(monthly_intervals_bounds)
        # Create the index array
        indexes = np.arange(np.sum(monthly_intervals_bounds))
        # Use numpy's split function to divide indexes at cumulative bounds
        monthly_intervals_int = np.split(indexes, cumulative_bounds[:-1])
        # Convert numpy arrays to lists
        monthly_intervals_int = [lst.tolist() for lst in monthly_intervals_int]
        # Get the count of monthly intervals
        monthly_intervals_count = len(monthly_intervals_int)

        label_scenario = data.get('label_scenario')
        solver = data.get('solver')

        windSolarChecked_str = data.get('windSolarChecked')
        windSolarChecked = [True, True]  # Initialize with a default value
        try:
            if windSolarChecked_str:
                windSolarChecked = json.loads(windSolarChecked_str)
        except json.JSONDecodeError:
            print("Invalid JSON received for windSolarChecked")

        imbalanceCongestionChecked_str = data.get('imbalanceCongestionChecked')
        # Initialize with a default value
        imbalanceCongestionChecked = [True, True]
        try:
            if imbalanceCongestionChecked_str:
                imbalanceCongestionChecked = json.loads(
                    imbalanceCongestionChecked_str)
        except json.JSONDecodeError:
            print("Invalid JSON received for imbalanceCongestionChecked")

        # Checking single values for None
        single_values_to_check = {
            'efficiency': efficiency,
            'power_output': power_output,
            'bess_ratio': bess_ratio,
            'transportCostType': transportCostType,
            'fixedkWcontract': fixedkWcontract,
            'kWfixedvalue': kWfixedvalue,
            'kWmaxweighted': kWmaxweighted,
            'charge_cost': charge_cost,
            'discharge_cost': discharge_cost,
            'curtailment_cost': curtailment_cost,
            'KWcontract_costs': KWcontract_costs,
            'KWmax_costs': KWmax_costs,
            'tckWh_cost': tckWh_cost,
            'vastrecht': vastrecht,
            'grid_connection': grid_connection,
            'tot_cycles': tot_cycles,
            'solver': solver,
            'windSolarChecked': windSolarChecked,
            'imbalanceCongestionChecked': imbalanceCongestionChecked,
            'weekly_intervals_count': weekly_intervals_count,
            'monthly_intervals_count': monthly_intervals_count
        }

        for name, single_val in single_values_to_check.items():
            if single_val is None:
                print(f"{name} is None.")
                success = 0
                break

        if success == 1:
            tasks.append((task_id, session_id, label_scenario, efficiency, power_output, bess_ratio, transportCostType, fixedkWcontract, kWfixedvalue, kWmaxweighted,
                          charge_cost, discharge_cost, curtailment_cost, KWcontract_costs, KWmax_costs,
                          vastrecht, grid_connection, tot_cycles, yearDataset, solver, windSolarChecked,
                          imbalanceCongestionChecked, timesteps, price_i_take, price_i_feed, time_series, price_c, volume_c,
                          renewable_generation, solar_generation, wind_generation, weekly_intervals_int, weekly_intervals_count, monthly_intervals_int, monthly_intervals_count, session_label, tckWh_cost))

        if yearDataset not in oneMWAddedForYear and add1MW:
            oneMWAddedForYear.append(yearDataset)
            # make a new taskID
            newTaskID = str(uuid.uuid4())

            # add the new task to the tasks list
            C_value = tasks[0][5]
            name = f"1MW_{C_value}C-{yearDataset}"
            print(f">>>Adding {name} scenario")
            tasks.insert(0, (newTaskID, session_id, name, efficiency, 1, C_value, transportCostType, False, kWfixedvalue, kWmaxweighted,
                             charge_cost, discharge_cost, curtailment_cost, KWcontract_costs, KWmax_costs,
                             vastrecht, grid_connection, tot_cycles, yearDataset, solver, windSolarChecked,
                             imbalanceCongestionChecked, timesteps, price_i_take, price_i_feed, time_series, price_c, volume_c,
                             renewable_generation, solar_generation, wind_generation, weekly_intervals_int, weekly_intervals_count, monthly_intervals_int, monthly_intervals_count, session_label, tckWh_cost))

    if success == 1:
        print(f"Successfully created {len(tasks)} tasks.")
        if len(tasks) >= 3:
            print(">>>Starting computation with ProcessPoolExecutor")

            max_workers = 40
            num_cores = os.cpu_count() or 8
            max_workers = num_cores - 1
            print(f"Found {num_cores} Cores, using {max_workers}")
            # with ProcessPoolExecutor(max_workers=max_workers) as executor:

            with ProcessPoolExecutor() as executor:
                future_to_task = None
                try:
                    future_to_task = {executor.submit(
                        single_scenario_computation, stop_event, computations, *task): task[0] for task in tasks}
                    running_futures[session_id] = future_to_task.keys()
                except Exception as e:
                    print(f"Exception encountered: {e}")
                    traceback.print_exc()

                if future_to_task is not None:
                    for future in as_completed(future_to_task):
                        task_id = future_to_task[future]

                        try:
                            print(f"Task {task_id} completed.")
                            result = future.result()

                            if session_id not in results:
                                results[session_id] = {}

                            results[session_id][task_id] = result
                        except Exception as e:
                            print(
                                f"Task {task_id} generated an exception: {e}")
                            traceback.print_exc()
        else:
            for task in tasks:
                try:
                    print(f"Running task {task[0]} without parallelism.")
                    result = single_scenario_computation(
                        stop_event, computations, *task)
                    if session_id not in results:
                        results[session_id] = {}

                    results[session_id][task[0]] = result
                except Exception as e:
                    print(f"Task {task[0]} generated an exception: {e}")
                    traceback.print_exc()

        # Check if all the results are filled - there are as many resuls filled/completed as there are taskIds
        if len(results.get(session_id, {})) == len(tasks):
            session_statuses[session_id] = States.COMPLETED.serialize()
            print(">>>Session ID", session_id, States.COMPLETED.serialize())
        elif session_statuses[session_id] != States.STOPPED.serialize():
            print(">>>Session ID", session_id, States.FAILURE.serialize())
            session_statuses[session_id] = States.FAILURE.serialize()
    else:
        print(">>>Something is null")
        print(">>>Session ID", session_id, States.FAILURE.serialize())
        session_statuses[session_id] = States.FAILURE.serialize()


@app.route('/cablepooling/compute_model', methods=['POST'])
def compute_model():
    print(">>>API-POST: /compute_model")
    data = request.json  # Get the input data from the front end
    # Generate a unique session ID for your device
    session_id = str(uuid.uuid4())
    print(">>>Generated Session ID:", session_id)
    if data is not None:
        # get size of data
        payload_size = get_data_size(data)
        print(">>>Payload size:", payload_size)

        # Generate a unique task ID for each scenario
        task_ids = []
        if len(data) > 0:
            newTaskIDs = [str(uuid.uuid4()) for _ in range(len(data))]
            task_ids += newTaskIDs

        print(">>>Generated Task IDs:", task_ids)

        # Set the initial status as pending for your device
        session_statuses[session_id] = States.PENDING.serialize()

        # Spin off the heavy work to a separate thread.
        thread_compute_session = Thread(
            target=threaded_compute_session, args=(task_ids, session_id, data))
        thread_compute_session.start()

        return jsonify({"session_id": session_id, "task_ids": task_ids}), 202
    return jsonify({"error": "No data received"}), 400


@app.route('/cablepooling/compute_status/<session_id>', methods=['GET'])
def compute_status(session_id):
    if session_id in session_statuses:
        status = session_statuses[session_id]

        # Loop over the computations and check the status
        if session_id in results:
            for task_id, comp in reversed(results[session_id].items()):
                # If there is an Id in the results, it needs to be send and change the status to Sent
                if len(results.get(session_id, {})) > 0 and task_id in results[session_id] and results[session_id][task_id]["status"] == States.COMPLETED.serialize():
                    print(">>>Sending result for task ID: ", task_id)
                    results[session_id][task_id]["status"] = States.SENT.serialize()
                    results[session_id][task_id]["taskID"] = task_id

                    result = results[session_id][task_id]
                    data_size = get_data_size(result)
                    result["size"] = data_size
                    return jsonify(result)

        if status == States.COMPLETED.serialize():
            return jsonify({"status": States.COMPLETED.serialize()})
        elif status == States.PENDING.serialize():
            if session_id in computations:
                # Initialize empty list if session_id not in run_status
                if session_id not in run_status:
                    run_status[session_id] = []

                required_length = len(computations[session_id])
                run_status[session_id].extend(
                    [None] * (required_length - len(run_status[session_id])))

                for idx, (task_id, comp) in enumerate(reversed(list(computations[session_id].items()))):

                    if comp is not None:
                        run_status_value = comp.get_run_status()
                        run_status[session_id][-idx -
                                               1] = run_status_value if run_status_value is not None else "No run status found"
                    else:
                        run_status[session_id][-idx-1] = "No computation found"

                return jsonify({"status": States.PENDING.serialize(), "run_status": run_status[session_id]}), 202
            return jsonify({"status": States.PENDING.serialize()}), 202
        elif status == States.FAILURE.serialize():
            return jsonify({"status": States.FAILURE.serialize()})
        elif status == States.STOPPED.serialize():
            del session_statuses[session_id]

            stop_event.clear()
            return jsonify({"status": States.STOPPED.serialize()})
    return jsonify({"status": "session not found"}), 404


@app.route('/cablepooling/get_state', methods=['GET'])
def get_state():
    return jsonify({"state": States.RUNNING.serialize()})


@app.route('/cablepooling/get_last_results', methods=['GET'])
def get_last_results():
    # Check if there are results
    if results:
        last_result = list(results.values())[-1]
        return jsonify(last_result)
    else:
        return jsonify({"error": "No results available"})


@app.route('/cablepooling/compute_model/stop/<session_id>', methods=['GET'])
def stop_compute_model(session_id):
    # Signal all processes to stop

    print(f">>>Stopping request for session ID: {session_id}")
    stop_event.set()

    print("computations", computations)

    if session_id in computations:
        print(f"Found {len(computations[session_id])} computations")
        for task_id, comp in computations[session_id].items():
            if comp is not None:
                print(
                    f">>>Stopping computation for session ID: {session_id}, task ID: {task_id}")
                comp.stop()
            else:
                print(">>>Computation object is None")

        del computations[session_id]

    if session_id in running_futures:
        for future in running_futures[session_id]:
            future.cancel()
        del running_futures[session_id]
    if session_id in results:
        del results[session_id]
    if session_id in run_status:
        del run_status[session_id]

    session_statuses[session_id] = States.STOPPED.serialize()

    return jsonify({"status": States.STOPPED.serialize()}), 202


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
                    output_df = create_output_df(model, pd)

                    sheet_name = 'Main' if idx == 0 else f'Scenario {idx}'
                    if output_df is not None:
                        output_df.to_excel(
                            writer, sheet_name=sheet_name, index=False)
                        sheet_count += 1
                else:
                    print(f">>>No model variables for task_id: {task_id}")

            if sheet_count == 0:
                # Create an empty DataFrame and a default sheet
                pd.DataFrame().to_excel(writer, sheet_name='Default')
    except Exception as e:
        print(">>>An error occurred while exporting results to Excel:", e)


if __name__ == '__main__':
    global manager, stop_event, computations

    os.environ['GRB_LICENSE_FILE'] = os.path.join(
        os.path.dirname(os.path.abspath(__file__)), 'gurobi.lic')
    os.environ['NEOS_EMAIL'] = 'matssteerneman@ventolines.nl'

    manager = Manager()
    stop_event = manager.Event()
    computations = manager.dict()

    print(">>>Starting server...")

    user = os.getlogin()
    print(">>>Found User:", user)

    app.run(debug=False, port=5001)
