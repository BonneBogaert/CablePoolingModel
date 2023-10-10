import sys


def get_data_size(json_data):
    data_size = sys.getsizeof(json_data)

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
