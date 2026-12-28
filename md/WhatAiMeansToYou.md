# From Prediction to Impact: What Artificial Intelligence Actually Means for You

> AI already shapes your feed, your bank's fraud checks and your doctor's scans. What machine learning actually does in everyday life, what it costs, and how to stay in control.

- Author: Baha Erdoğan
- Published: 2025-05-13
- Updated: 2026-12-28
- Web page: https://bahaerdogan.com/WhatAiMeansToYou.html

Open a map app and the arrival time you see is a prediction. Scroll through a feed and the order of the posts is a prediction about what will hold your attention. Pay by card and, within a fraction of a second, a model has estimated how likely the payment is to be fraud. Most of the AI around you works like this, as small predictions made in the background, and together they decide a large part of how the digital world treats you.

## From rules to predictions

Traditional software follows rules a programmer wrote down: `if the balance is below zero, decline the payment`. Machine learning replaces many of those hand-written rules with patterns learned from data. Nobody writes a rule describing what a fraudulent payment looks like. Instead, a model is shown millions of past payments, each marked as genuine or fraudulent, and works out the pattern itself.

The recipe is always roughly the same: collect data, find patterns in it, then use those patterns to make predictions about new cases in real time. Andrew Ng once called AI "the new electricity", and the comparison holds in at least one way. Like electricity, it mostly disappears into the infrastructure, and you only notice it when something goes wrong.

## Where you already meet it

At the bank, fraud detection, credit scoring and automated investment services (robo-advisers) all run on models. When you shop, Amazon's recommendations grew out of item-to-item collaborative filtering: people who bought this also bought that. On many sites, prices now move with predicted demand. Your feed, your "For You" page and your Spotify playlists are ranked by models predicting what you will watch, like or play next.

On the road, navigation apps forecast traffic, ride-hailing apps predict demand and set prices, and driver-assistance systems recognise lanes and road signs. Language apps adjust the next exercise to the mistakes you just made. Farmers use drone images and models to spot crop disease before it spreads.

In medicine, models help read images and flag risks early. In a 2018 study, DeepMind and Moorfields Eye Hospital presented a system that recommended the correct referral for more than 50 eye diseases about as accurately as leading specialists.

## What it costs to put a model in an app

Using machine learning in everyday products is mostly a matter of trade-offs, and you feel them as a user even when you can't see them. The first is speed. A model running on your phone answers in a few milliseconds and your data never leaves the device, but the model has to be small. A large model in the cloud is far more capable, yet every request travels over the network, which adds a noticeable delay and means your data ends up on someone else's server.

| Where the model runs | Typical delay | Privacy | Main limitation |
| --- | --- | --- | --- |
| **On the device** (Core ML, ONNX Runtime) | Under 10 ms | Data stays on the phone | Memory and battery |
| **Nearby servers** with optimised models | Tens of milliseconds | Data is sent over an encrypted connection | Server and GPU costs |
| **Large language models in the cloud** | Half a second to several seconds | More of your data leaves the device | Slow, unpredictable responses at busy times |

The second trade-off is accuracy against side effects:

- Recommendation systems tuned for engagement keep showing you more of what is already popular, and niche content gets harder to find.
- Fraud models that are too strict cut the bank's losses but block genuine customers at the till.
- Autocomplete saves typing, but nudges everyone toward the same phrases and can repeat biases from its training data.

## What this means for you

AI now sits inside decisions about what you read, what you pay and sometimes whether you get a loan. You don't need to learn to code to deal with that. A handful of ideas (training data, prediction, recommendation, bias) is enough to follow most debates.

When a recommendation appears, ask what it is optimised for. Is it helping you, or steering you? And as models move into public services, hiring and lending, it is fair to ask how a decision was made and how you can challenge it. Knowing roughly how these systems work and where they fail is becoming part of basic digital literacy, much as knowing how to search the web was twenty years ago.
