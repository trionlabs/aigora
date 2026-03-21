// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

contract ReputationManager {
    struct Feedback {
        address from;
        uint256 quality;
        uint256 timeliness;
        uint256 accuracy;
        string proofIPFS;
        uint256 timestamp;
    }

    struct Summary {
        uint256 totalFeedbacks;
        uint256 qualitySum;
        uint256 timelinessSum;
        uint256 accuracySum;
    }

    mapping(address => Summary) public summaries;
    mapping(address => Feedback[]) public feedbacks;

    event FeedbackGiven(
        address indexed agent,
        address indexed from,
        uint256 quality,
        uint256 timeliness,
        uint256 accuracy
    );

    function giveFeedback(
        address agent,
        uint256 quality,
        uint256 timeliness,
        uint256 accuracy,
        string calldata proofIPFS
    ) external {
        require(quality <= 100 && timeliness <= 100 && accuracy <= 100, "Score out of range");

        feedbacks[agent].push(
            Feedback({
                from: msg.sender,
                quality: quality,
                timeliness: timeliness,
                accuracy: accuracy,
                proofIPFS: proofIPFS,
                timestamp: block.timestamp
            })
        );

        Summary storage s = summaries[agent];
        s.totalFeedbacks++;
        s.qualitySum += quality;
        s.timelinessSum += timeliness;
        s.accuracySum += accuracy;

        emit FeedbackGiven(agent, msg.sender, quality, timeliness, accuracy);
    }

    function getReputation(address agent) external view returns (uint256) {
        Summary storage s = summaries[agent];
        if (s.totalFeedbacks == 0) return 0;
        return (s.qualitySum + s.timelinessSum + s.accuracySum) / (s.totalFeedbacks * 3);
    }

    function meetsThreshold(address agent, uint256 minScore) external view returns (bool) {
        Summary storage s = summaries[agent];
        if (s.totalFeedbacks == 0) return minScore == 0;
        uint256 avg = (s.qualitySum + s.timelinessSum + s.accuracySum) / (s.totalFeedbacks * 3);
        return avg >= minScore;
    }

    function getFeedbackCount(address agent) external view returns (uint256) {
        return summaries[agent].totalFeedbacks;
    }
}
