SELECT
  get(get(params, 'switch:0'), 'voltage') AS voltage,
  get(get(params, 'switch:0'), 'apower') AS apower,
  get(get(params, 'switch:0'), 'current') AS current,
  get(get(get(params, 'switch:0'), 'aenergy'), 'total') AS aenergy_total,
  get(get(params, 'switch:0'), 'output') AS output,
  topic(1) AS device_id
FROM '+/events/rpc'
WHERE method = 'NotifyStatus' and IsUndefined(get(params, 'switch:0')) = False