import json
import boto3
import uuid

s_client = boto3.client('iotsitewise')
iotdata = boto3.client('iot-data')

def save_data_to_sitewise(events):
    entries = []

    for event in events:
        device_id = event.get('device_id')
        timestamp_in_seconds = int(event.get('ts'))

        for key, value in event.items():
            if key == 'device_id':
                continue

            value_type = 'booleanValue' if isinstance(value, bool) else 'doubleValue'

            property_alias = f"{device_id}/{key}"
            
            entry = {
                'entryId': str(uuid.uuid4()),
                'propertyAlias': property_alias,
                'propertyValues': [
                    {
                        'value': { value_type: value },
                        'timestamp': { 'timeInSeconds': timestamp_in_seconds },
                        'quality': 'GOOD'
                    },
                ]
            }
            entries.append(entry)

    print("Entries:", entries)
    if entries:
        while len(entries) > 0:
            result = s_client.batch_put_asset_property_value(entries=entries[:10])
            entries = entries[10:]
            print("Result:", result)


def get_historic_data(device_id, prev_ts):
    rpc = {
        "id": 1,
        "src": "em_energy_updater",
        "method": "EM1Data.GetData",
        "params": {
            "id": 0,
            "ts": prev_ts + 10
        }
    }
    #request the historic data from the device
    iotdata.publish(topic=f"{device_id}/rpc", qos=1, payload=json.dumps(rpc))

def process_getdata_response(data):
    device_id = data["src"]
    ts = data["result"]["data"][0]["ts"]
    events = []
    for values in data["result"]["data"][0]["values"]:
        total_act_energy = values[0]
        avg_voltage = values[10]
        avg_current = values[13]
        event = {
            "ts": ts,
            "device_id": device_id,
            "total_act_energy": total_act_energy,
            "avg_voltage": avg_voltage,
            "avg_current": avg_current
        }
        ts += 60
        events.append(event)
    save_data_to_sitewise(events)

def lambda_handler(event, context):
    device_id = event.get('device_id')
    if device_id == "em_energy_updater":
        print("Processing getdata response")
        process_getdata_response(event)
        return {
            'statusCode': 200,
            'body': json.dumps('Hello from Lambda!')
        }
    timestamp_in_seconds = int(event.get('ts'))
    
    resp = s_client.get_asset_property_value(propertyAlias = f"{device_id}/total_act_energy")
    prev_ts = resp["propertyValue"]["timestamp"]["timeInSeconds"]

    print("Timestamp:", timestamp_in_seconds)
    print("Previous Timestamp:", prev_ts)
    print("Difference:", timestamp_in_seconds - prev_ts)

    if timestamp_in_seconds > prev_ts + 63:
        # call sitewise to get historic data
        print("There is a gap, getting historic data")
        get_historic_data(device_id, prev_ts)
    else:
        print("No gaps, saving current data")
        save_data_to_sitewise([event])

    return {
        'statusCode': 200,
        'body': json.dumps('Hello from Lambda!')
    }
