const API_URL = "http://127.0.0.1:8000";



const loggedUser = JSON.parse(
    localStorage.getItem("loggedUser")
);

const accessToken =
    localStorage.getItem("accessToken");


if (
    !loggedUser ||
    !accessToken
) {

    localStorage.removeItem(
        "loggedUser"
    );

    localStorage.removeItem(
        "accessToken"
    );

    window.location.href =
        "login.html";
}



function getAuthHeaders() {

    return {
        "Content-Type":
            "application/json",

        "Authorization":
            `Bearer ${accessToken}`
    };
}



function handleUnauthorized(
    response
) {

    if (
        response.status === 401
    ) {

        localStorage.removeItem(
            "loggedUser"
        );

        localStorage.removeItem(
            "accessToken"
        );

        window.location.href =
            "login.html";

        return true;
    }

    return false;
}



let statusChartInstance =
    null;

let votesChartInstance =
    null;



async function loadTeamReport() {

    try {


        const proposalsResponse =
            await fetch(
                `${API_URL}/proposals`,
                {
                    method:
                        "GET",

                    headers:
                        getAuthHeaders()
                }
            );


        if (
            handleUnauthorized(
                proposalsResponse
            )
        ) {
            return;
        }


        const proposals =
            await proposalsResponse.json();


        if (
            !proposalsResponse.ok
        ) {

            console.error(
                "PROPOSALS REPORT ERROR:",
                proposals
            );

            return;
        }


        if (
            !Array.isArray(
                proposals
            )
        ) {

            console.error(
                "Invalid proposals response:",
                proposals
            );

            return;
        }



        let totalTeamMembers =
            0;


        try {

            const membersResponse =
                await fetch(
                    `${API_URL}/teams/members-count`,
                    {
                        method:
                            "GET",

                        headers:
                            getAuthHeaders()
                    }
                );


            if (
                handleUnauthorized(
                    membersResponse
                )
            ) {
                return;
            }


            const membersData =
                await membersResponse.json();


            if (
                membersResponse.ok &&
                membersData.status ===
                    "success"
            ) {

                totalTeamMembers =
                    Number(
                        membersData
                            .total_members ||
                        0
                    );

            } else {

                console.error(
                    "MEMBERS COUNT ERROR:",
                    membersData
                );
            }


        } catch (error) {

            console.error(
                "TEAM MEMBERS COUNT ERROR:",
                error
            );
        }



        const reportData =
            [];


        for (
            const proposal
            of proposals
        ) {

            let totalVotes =
                0;

            let totalContestations =
                0;


           

            try {

                const resultsResponse =
                    await fetch(
                        `${API_URL}/proposals/${proposal.id}/results`,
                        {
                            method:
                                "GET",

                            headers:
                                getAuthHeaders()
                        }
                    );


                if (
                    handleUnauthorized(
                        resultsResponse
                    )
                ) {
                    return;
                }


                const results =
                    await resultsResponse.json();


                if (
                    resultsResponse.ok &&
                    results.status ===
                        "success"
                ) {

                    totalVotes =
                        Number(
                            results.total_votes ||
                            0
                        );
                }


            } catch (error) {

                console.error(
                    `Failed to load results for proposal ${proposal.id}:`,
                    error
                );
            }



            try {

                const contestationsResponse =
                    await fetch(
                        `${API_URL}/proposals/${proposal.id}/contestations`,
                        {
                            method:
                                "GET",

                            headers:
                                getAuthHeaders()
                        }
                    );


                if (
                    handleUnauthorized(
                        contestationsResponse
                    )
                ) {
                    return;
                }


                const contestations =
                    await contestationsResponse.json();


                if (
                    contestationsResponse.ok
                ) {

                    totalContestations =
                        Number(
                            contestations
                                .total_contestations ||
                            0
                        );
                }


            } catch (error) {

                console.error(
                    `Failed to load contestations for proposal ${proposal.id}:`,
                    error
                );
            }


        

            reportData.push(
                {
                    proposal:
                        proposal,

                    totalVotes:
                        totalVotes,

                    totalContestations:
                        totalContestations
                }
            );
        }


       

        updateSummaryCards(
            reportData,
            totalTeamMembers
        );


        renderStatusChart(
            reportData
        );


        renderVotesChart(
            reportData
        );


        renderReportsTable(
            reportData
        );


    } catch (error) {

        console.error(
            "Failed to load team report:",
            error
        );
    }
}




function updateSummaryCards(
    data,
    totalTeamMembers
) {

    const proposals =
        data.map(
            item =>
                item.proposal
        );


 

    const total =
        proposals.length;


    const active =
        proposals.filter(
            proposal =>
                proposal.status ===
                "proposed"
        ).length;


    const approved =
        proposals.filter(
            proposal =>
                proposal.status ===
                "approved"
        ).length;


    const rejected =
        proposals.filter(
            proposal =>
                proposal.status ===
                "rejected"
        ).length;


    const contested =
        proposals.filter(
            proposal =>
                proposal.status ===
                "contested"
        ).length;


  

    const totalVotes =
        data.reduce(
            (
                sum,
                item
            ) =>
                sum +
                item.totalVotes,
            0
        );




    const totalContestations =
        data.reduce(
            (
                sum,
                item
            ) =>
                sum +
                item.totalContestations,
            0
        );




    setText(
        "totalProposals",
        total
    );


    setText(
        "activeProposals",
        active
    );


    setText(
        "approvedProposals",
        approved
    );


    setText(
        "rejectedProposals",
        rejected
    );


    setText(
        "contestedProposals",
        contested
    );


    setText(
        "totalVotes",
        totalVotes
    );


    setText(
        "totalContestations",
        totalContestations
    );



    const participationValues =
        [];


    data.forEach(
        item => {


            if (
                item.proposal
                    .vote_type ===
                "task_assignment"
            ) {

                return;
            }


            if (
                totalTeamMembers > 0
            ) {

                let participationRate =
                    (
                        item.totalVotes /
                        totalTeamMembers
                    ) * 100;



                participationRate =
                    Math.min(
                        participationRate,
                        100
                    );


                participationValues.push(
                    participationRate
                );
            }
        }
    );


    let averageParticipation =
        0;


    if (
        participationValues.length >
        0
    ) {

        const totalParticipation =
            participationValues.reduce(
                (
                    sum,
                    value
                ) =>
                    sum +
                    value,
                0
            );


        averageParticipation =
            totalParticipation /
            participationValues.length;
    }


    setText(
        "participationRate",
        `${Math.round(
            averageParticipation
        )}%`
    );
}



function setText(
    elementId,
    value
) {

    const element =
        document.getElementById(
            elementId
        );


    if (
        element
    ) {

        element.innerText =
            value;
    }
}



function renderStatusChart(
    data
) {

    const counts = {

        proposed:
            0,

        in_review:
            0,

        approved:
            0,

        rejected:
            0,

        contested:
            0
    };


    data.forEach(
        item => {

            const proposalStatus =
                item.proposal.status;


            if (
                Object.prototype
                    .hasOwnProperty.call(
                        counts,
                        proposalStatus
                    )
            ) {

                counts[
                    proposalStatus
                ]++;
            }
        }
    );


    const canvas =
        document.getElementById(
            "statusChart"
        );


    if (
        !canvas
    ) {
        return;
    }


    if (
        statusChartInstance
    ) {

        statusChartInstance.destroy();

        statusChartInstance =
            null;
    }


    statusChartInstance =
        new Chart(
            canvas,
            {

                type:
                    "doughnut",


                data: {

                    labels: [
                        "Active",
                        "In Review",
                        "Approved",
                        "Rejected",
                        "Contested"
                    ],


                    datasets: [
                        {

                            data: [
                                counts.proposed,
                                counts.in_review,
                                counts.approved,
                                counts.rejected,
                                counts.contested
                            ],

                            borderWidth:
                                2
                        }
                    ]
                },


                options: {

                    responsive:
                        true,

                    maintainAspectRatio:
                        true,

                    aspectRatio:
                        1,

                    cutout:
                        "60%",


                    animation: {

                        duration:
                            1000,

                        animateRotate:
                            true,

                        animateScale:
                            true
                    },


                    interaction: {

                        mode:
                            "nearest",

                        intersect:
                            true
                    },


                    plugins: {

                        legend: {

                            position:
                                "bottom",

                            labels: {

                                boxWidth:
                                    14,

                                padding:
                                    15
                            }
                        },


                        tooltip: {

                            enabled:
                                true
                        }
                    }
                }
            }
        );
}



function renderVotesChart(
    data
) {

    const votingProposals =
        data.filter(
            item =>
                item.proposal
                    .vote_type !==
                "task_assignment"
        );


    const labels =
        votingProposals.map(
            item =>
                item.proposal.title
        );


    const values =
        votingProposals.map(
            item =>
                item.totalVotes
        );


    const canvas =
        document.getElementById(
            "votesChart"
        );


    if (
        !canvas
    ) {
        return;
    }


    if (
        votesChartInstance
    ) {

        votesChartInstance.destroy();

        votesChartInstance =
            null;
    }


    votesChartInstance =
        new Chart(
            canvas,
            {

                type:
                    "bar",


                data: {

                    labels:
                        labels,


                    datasets: [
                        {

                            label:
                                "Total Votes",

                            data:
                                values,

                            borderWidth:
                                1
                        }
                    ]
                },


                options: {

                    responsive:
                        true,

                    maintainAspectRatio:
                        false,


                    animation: {

                        duration:
                            800
                    },


                    interaction: {

                        mode:
                            "index",

                        intersect:
                            false
                    },


                    plugins: {

                        legend: {

                            display:
                                false
                        },


                        tooltip: {

                            enabled:
                                true
                        }
                    },


                    scales: {

                        y: {

                            beginAtZero:
                                true,

                            ticks: {

                                precision:
                                    0
                            }
                        },


                        x: {

                            ticks: {

                                maxRotation:
                                    45,

                                minRotation:
                                    0
                            }
                        }
                    }
                }
            }
        );
}




function renderReportsTable(
    data
) {

    const tbody =
        document.getElementById(
            "reportsTableBody"
        );


    if (
        !tbody
    ) {
        return;
    }


    tbody.innerHTML =
        "";


    if (
        data.length === 0
    ) {

        tbody.innerHTML = `

            <tr>

                <td
                    colspan="6"
                    class="text-center text-muted"
                >
                    No proposals available.
                </td>

            </tr>
        `;

        return;
    }


    data.forEach(
        item => {

            const proposal =
                item.proposal;


            const statusColor =
                getStatusColor(
                    proposal.status
                );


            tbody.innerHTML += `

                <tr>

                    <td>

                        <strong>
                            ${proposal.title}
                        </strong>

                    </td>


                    <td>

                        ${formatVoteType(
                            proposal.vote_type
                        )}

                    </td>


                    <td>

                        <span
                            class="badge bg-${statusColor}"
                        >

                            ${formatStatus(
                                proposal.status
                            )}

                        </span>

                    </td>


                    <td>

                        ${
                            proposal.vote_type ===
                            "task_assignment"
                                ? "N/A"
                                : item.totalVotes
                        }

                    </td>


                    <td>

                        ${item.totalContestations}

                    </td>


                    <td>

                        ${
                            proposal.vote_type ===
                            "task_assignment"
                                ? "N/A"
                                : proposal.minimum_votes
                        }

                    </td>

                </tr>
            `;
        }
    );
}




function formatStatus(
    statusValue
) {

    if (
        statusValue ===
        "proposed"
    ) {
        return "Active";
    }


    if (
        statusValue ===
        "in_review"
    ) {
        return "In Review";
    }


    if (
        statusValue ===
        "approved"
    ) {
        return "Approved";
    }


    if (
        statusValue ===
        "rejected"
    ) {
        return "Rejected";
    }


    if (
        statusValue ===
        "contested"
    ) {
        return "Contested";
    }


    return statusValue;
}




function getStatusColor(
    statusValue
) {

    if (
        statusValue ===
        "proposed"
    ) {
        return "primary";
    }


    if (
        statusValue ===
        "in_review"
    ) {
        return "info";
    }


    if (
        statusValue ===
        "approved"
    ) {
        return "success";
    }


    if (
        statusValue ===
        "rejected"
    ) {
        return "danger";
    }


    if (
        statusValue ===
        "contested"
    ) {
        return "warning";
    }


    return "secondary";
}




function formatVoteType(
    type
) {

    if (
        type ===
        "task_assignment"
    ) {

        return "Task Assignment";
    }


    if (
        type === "yes_no" ||
        type === "Yes/No"
    ) {

        return "Yes / No";
    }


    if (
        type === "a_b" ||
        type === "A/B"
    ) {

        return "A / B";
    }


    if (
        type === "multiple" ||
        type === "multiple_choice" ||
        type === "Multi-option"
    ) {

        return "Multi-option";
    }


    if (
        type ===
        "pro_contra"
    ) {

        return "Pro / Contra";
    }


    return type;
}



loadTeamReport();



setInterval(
    () => {

        loadTeamReport();

    },
    10000
);