MQTT.subscribe("hello", function(topicName, message){
  console.log("Message:", message);
  console.log(JSON.parse(message));
});