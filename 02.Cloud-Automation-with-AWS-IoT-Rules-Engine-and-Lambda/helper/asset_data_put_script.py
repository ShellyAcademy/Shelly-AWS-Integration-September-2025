import json
import boto3
import uuid
import time

s_client = boto3.client('iotsitewise')

def lambda_handler(event, context):
    device_id = event.get('device_id')
    timestamp_in_seconds = int(time.time())

    entries = []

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
        result = s_client.batch_put_asset_property_value(entries=entries)
        print("Result:", result)

    return {
        'statusCode': 200, 'body': json.dumps('Data processed by Lambda')
    }