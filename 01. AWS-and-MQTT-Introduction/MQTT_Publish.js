msg = {
  message:"Hello Shelly!"
};
MQTT.publish("hello", JSON.stringify(msg));