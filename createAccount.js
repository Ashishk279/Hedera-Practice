import {
    Client,
    PrivateKey,
    AccountCreateTransaction,
    Hbar
} from "@hashgraph/sdk";

import { configDotenv } from "dotenv";
import fetch from "node-fetch"; // Import node-fetch

configDotenv();

const main = async () => {
    const operatorId = process.env.OPERATOR_ID;
    const operatorKey = process.env.OPERATOR_KEY;

    // Ensure operatorId and operatorKey are defined
    if (!operatorId || !operatorKey) {
        throw new Error("OPERATOR_ID and OPERATOR_KEY must be set in .env file");
    }

    const client = Client.forTestnet()
        .setOperator(operatorId, operatorKey);

    // Generates a new ECDSA key pair in memory
    const newPrivateKey = PrivateKey.generateECDSA();
    const newPublicKey = newPrivateKey.publicKey;

    console.log("New Private Key: ", newPrivateKey.toString());
    console.log("New Public Key: ", newPublicKey.toString());

    const transaction = new AccountCreateTransaction()
    .setECDSAKeyWithAlias(newPublicKey)          // set the account key with alias
    .setInitialBalance(new Hbar(20)); 

    const txResponse = await transaction.execute(client);
    const receipt = await txResponse.getReceipt(client);
    const newAccountId = receipt.accountId;

    console.log(`Hedera Account created: ${newAccountId}`);
    console.log(`EVM Address: 0x${newPublicKey.toEvmAddress()}`);

     console.log("Waiting for Mirror Node to update...\n");
  await new Promise(resolve => setTimeout(resolve, 6000));

    const mirrorNodeUrl = `https://testnet.mirrornode.hedera.com/api/v1/accounts/${newAccountId}`;

    try {
        const response = await fetch(mirrorNodeUrl);
        const data = await response.json();
        console.log("Data: ", data)
        if (data.balance && data.balance.balance) {
            const balanceInTinybars = data.balance.balance;
            const balanceInHbar = balanceInTinybars / 100_000_000;

            console.log(`Account balance: ${balanceInHbar} ℏ\n`);
        } else {
            console.log("Account balance not yet available in Mirror Node");
        }
    } catch (error) {
        console.error("Error fetching balance from Mirror Node:", error);
    }

    client.close(); // Close the client to free resources
};

main().catch((error) => {
    console.error("Error in main:", error);
    process.exit(1);
});