
import json


def get_data_size(json_data):
    serialized_data = json.dumps(json_data)
    data_size = len(serialized_data.encode('utf-8'))

    # Convert to KB or MB for readability
    if data_size < 1024:
        size_str = f"{data_size} bytes"
    elif 1024 <= data_size < 1024 * 1024:
        size_str = f"{data_size / 1024:.2f} KB"
    else:
        size_str = f"{data_size / (1024 * 1024):.2f} MB"

    return size_str


def equalize_list_lengths(model, max_length):
    for key, value in model.items():
        if isinstance(value, list):
            diff_length = max_length - len(value)
            if diff_length > 0:
                model[key] = value + [None] * diff_length

    return model


def validValue(value, t):
    if value is None:
        return False
    # Check if the index t is within bounds
    if t >= len(value):
        return False
    # Check if the value is None or a string (including empty string)
    if value[t] is None or isinstance(value[t], str):
        return False

    try:
        # Try to convert the value to a float
        float_value = float(value[t])
        # Check if the float value is not zero
        if float_value != 0.0:
            return True
    except ValueError:
        pass  # If the conversion to float fails, it's not a valid float

    return False


def safe_float_convert(val):
    if val is None:
        return None

    if isinstance(val, (float, int)):
        return int(val) if val == int(val) else float(val)

    if isinstance(val, str):
        cleaned_value = val.replace(',', '.').replace('€', '').replace(' ', '')
        try:
            # check if cleaned_vaue contains a dot, then float else int
            if "." in cleaned_value:
                f_val = float(cleaned_value)
            else:
                f_val = int(cleaned_value)
            return int(f_val) if f_val == int(f_val) else f_val
        except ValueError:
            pass  # Handle below

    return None


def create_output_df(model, pd):
    try:
        # Your DataFrame creation code here
        # Since model.timesteps has the longest length
        max_length = len(model['timesteps'])
        # Equalize list lengths
        model = equalize_list_lengths(model, max_length)

        output_df = pd.DataFrame(model)

        return output_df
    except Exception as e:
        print(f"Exception while creating DataFrame: {e}")

    return None
