import { configDotenv } from "dotenv";
import fetch from "node-fetch"; // Import node-fetch
import {
    AccountId,
    PrivateKey,
    Client,
    TopicCreateTransaction,
    TopicMessageQuery,
    TopicMessageSubmitTransaction,
} from "@hashgraph/sdk";
configDotenv();

const setUpENVs = () => {
    const myAccountId = process.env.MY_ACCOUNT_ID;
    const myPrivateKey = process.env.MY_PRIVATE_KEY;

    const client = Client.forTestnet();

    // Set the operator account ID and operator private key
    client.setOperator(myAccountId, myPrivateKey);

    return client
}

const submitFirstMessage = async () => {
    let client = setUpENVs()

    let txResponse = await new TopicCreateTransaction().execute(client);

    let receipt = await txResponse.getReceipt(client);
    let topicId = receipt.topicId;
    console.log(`Your topic ID is: ${topicId}`);

    // Wait 5 seconds between consensus topic creation and subscription creation
  await new Promise((resolve) => setTimeout(resolve, 5000));

  new TopicMessageQuery()
    .setTopicId(topicId)
    .subscribe(client, null, (message) => {
      let messageAsString = Buffer.from(message.contents, "utf8").toString();
      console.log(
        `${message.consensusTimestamp.toDate()} Received: ${messageAsString}`
      );
    });

    
  // Send message to topic
  let sendResponse = await new TopicMessageSubmitTransaction({
    topicId: topicId,
    message: "Hey I am Ashish",
  }).execute(client);
  const getReceipt = await sendResponse.getReceipt(client);

  // Get the status of the transaction
  const transactionStatus = getReceipt.status;
  console.log("The message transaction status: " + transactionStatus.toString());
}


submitFirstMessage().catch((error) => {
    console.error("Error in main:", error);
    process.exit(1);
});
