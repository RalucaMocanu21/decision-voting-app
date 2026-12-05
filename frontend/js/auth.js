const API_URL =
    "http://127.0.0.1:8000";


const loginForm =
    document.getElementById(
        "loginForm"
    );



function getErrorMessage(
    data,
    fallback
) {

    if (!data) {
        return fallback;
    }


    return (
        data.message ||
        data.detail ||
        fallback
    );
}



if (loginForm) {

    loginForm.addEventListener(
        "submit",
        async function(event) {

            event.preventDefault();


            const emailInput =
                document.getElementById(
                    "email"
                );


            const passwordInput =
                document.getElementById(
                    "password"
                );


            const messageDiv =
                document.getElementById(
                    "message"
                );


            const email =
                emailInput.value
                    .trim()
                    .toLowerCase();


            const password =
                passwordInput.value;



            if (
                !email ||
                !password
            ) {

                messageDiv.innerHTML = `
                    <div class="alert alert-danger">
                        Please enter your email and password.
                    </div>
                `;

                return;
            }


            try {

                const response =
                    await fetch(
                        `${API_URL}/login`,
                        {
                            method:
                                "POST",

                            headers: {
                                "Content-Type":
                                    "application/json"
                            },

                            body:
                                JSON.stringify({
                                    email:
                                        email,

                                    password:
                                        password
                                })
                        }
                    );


                const data =
                    await response.json();


                console.log(
                    "LOGIN RESPONSE:",
                    data
                );


                if (
                    !response.ok
                ) {

                    messageDiv.innerHTML = `
                        <div class="alert alert-danger">
                            ${getErrorMessage(
                                data,
                                "Invalid email or password."
                            )}
                        </div>
                    `;

                    return;
                }



                if (
                    data.status ===
                    "success"
                ) {


                    if (
                        !data.access_token
                    ) {

                        console.error(
                            "ACCESS TOKEN MISSING:",
                            data
                        );


                        messageDiv.innerHTML = `
                            <div class="alert alert-danger">
                                Authentication token was not received.
                            </div>
                        `;

                        return;
                    }



                    if (
                        !data.user
                    ) {

                        console.error(
                            "USER DATA MISSING:",
                            data
                        );


                        messageDiv.innerHTML = `
                            <div class="alert alert-danger">
                                User information was not received.
                            </div>
                        `;

                        return;
                    }



                    localStorage.removeItem(
                        "accessToken"
                    );


                    localStorage.removeItem(
                        "loggedUser"
                    );



                    localStorage.setItem(
                        "accessToken",
                        data.access_token
                    );



                    localStorage.setItem(
                        "loggedUser",
                        JSON.stringify(
                            data.user
                        )
                    );

                    const savedToken =
                        localStorage.getItem(
                            "accessToken"
                        );


                    if (!savedToken) {

                        messageDiv.innerHTML = `
                            <div class="alert alert-danger">
                                Authentication token could not be saved.
                            </div>
                        `;

                        return;
                    }

                    messageDiv.innerHTML = `
                        <div class="alert alert-success">
                            Login successful!
                        </div>
                    `;


                    setTimeout(
                        () => {

                            window.location.href =
                                "dashboard.html";

                        },
                        700
                    );


                } else {

                    localStorage.removeItem(
                        "accessToken"
                    );


                    localStorage.removeItem(
                        "loggedUser"
                    );


                    messageDiv.innerHTML = `
                        <div class="alert alert-danger">
                            ${getErrorMessage(
                                data,
                                "Invalid email or password."
                            )}
                        </div>
                    `;
                }


            } catch (error) {

                console.error(
                    "LOGIN ERROR:",
                    error
                );


                localStorage.removeItem(
                    "accessToken"
                );


                localStorage.removeItem(
                    "loggedUser"
                );


                messageDiv.innerHTML = `
                    <div class="alert alert-danger">
                        Server connection error.
                    </div>
                `;
            }
        }
    );
}


function showResetPassword() {

    const section =
        document.getElementById(
            "resetPasswordSection"
        );


    if (!section) {
        return;
    }


    if (
        section.style.display ===
            "none" ||
        section.style.display ===
            ""
    ) {

        section.style.display =
            "block";


    } else {

        section.style.display =
            "none";
    }
}



function isValidPassword(
    password
) {

    const hasMinLength =
        password.length >= 8;


    const hasUppercase =
        /[A-Z]/.test(
            password
        );


    const hasNumber =
        /[0-9]/.test(
            password
        );


    return (
        hasMinLength &&
        hasUppercase &&
        hasNumber
    );
}



async function requestPasswordReset() {

    const emailInput =
        document.getElementById(
            "resetEmail"
        );


    const messageDiv =
        document.getElementById(
            "message"
        );


    if (
        !emailInput ||
        !messageDiv
    ) {
        return;
    }


    const email =
        emailInput.value
            .trim()
            .toLowerCase();


    if (!email) {

        messageDiv.innerHTML = `
            <div class="alert alert-danger">
                Please enter your account email.
            </div>
        `;

        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/request-password-reset`,
                {
                    method:
                        "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body:
                        JSON.stringify({
                            email:
                                email
                        })
                }
            );


        const data =
            await response.json();


        if (
            !response.ok
        ) {

            messageDiv.innerHTML = `
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        "Could not create password reset request."
                    )}
                </div>
            `;

            return;
        }


        if (
            data.status ===
            "success"
        ) {

            messageDiv.innerHTML = `
                <div class="alert alert-success">
                    ${data.message}
                </div>
            `;


            const confirmSection =
                document.getElementById(
                    "resetConfirmationSection"
                );


            if (
                confirmSection
            ) {

                confirmSection.style.display =
                    "block";
            }


        } else {

            messageDiv.innerHTML = `
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        "Could not create password reset request."
                    )}
                </div>
            `;
        }


    } catch (error) {

        console.error(
            "PASSWORD RESET REQUEST ERROR:",
            error
        );


        messageDiv.innerHTML = `
            <div class="alert alert-danger">
                Server connection error.
            </div>
        `;
    }
}



async function confirmPasswordReset() {

    const tokenInput =
        document.getElementById(
            "resetToken"
        );


    const newPasswordInput =
        document.getElementById(
            "newPassword"
        );


    const messageDiv =
        document.getElementById(
            "message"
        );


    if (
        !tokenInput ||
        !newPasswordInput ||
        !messageDiv
    ) {
        return;
    }


    const token =
        tokenInput.value.trim();


    const newPassword =
        newPasswordInput.value;




    if (!token) {

        messageDiv.innerHTML = `
            <div class="alert alert-danger">
                Please enter the temporary reset token.
            </div>
        `;

        return;
    }




    if (
        !isValidPassword(
            newPassword
        )
    ) {

        messageDiv.innerHTML = `
            <div class="alert alert-danger">
                Password must contain at least 8 characters,
                one uppercase letter and one number.
            </div>
        `;

        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/confirm-password-reset`,
                {
                    method:
                        "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body:
                        JSON.stringify({
                            token:
                                token,

                            new_password:
                                newPassword
                        })
                }
            );


        const data =
            await response.json();


        if (
            !response.ok
        ) {

            messageDiv.innerHTML = `
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        "Could not reset password."
                    )}
                </div>
            `;

            return;
        }


        if (
            data.status ===
            "success"
        ) {

            messageDiv.innerHTML = `
                <div class="alert alert-success">
                    ${data.message}
                </div>
            `;



            tokenInput.value =
                "";


            newPasswordInput.value =
                "";


            const emailInput =
                document.getElementById(
                    "resetEmail"
                );


            if (
                emailInput
            ) {

                emailInput.value =
                    "";
            }



            setTimeout(
                () => {

                    const resetSection =
                        document.getElementById(
                            "resetPasswordSection"
                        );


                    if (
                        resetSection
                    ) {

                        resetSection.style.display =
                            "none";
                    }


                    const confirmSection =
                        document.getElementById(
                            "resetConfirmationSection"
                        );


                    if (
                        confirmSection
                    ) {

                        confirmSection.style.display =
                            "none";
                    }

                },
                1800
            );


        } else {

            messageDiv.innerHTML = `
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        "Could not reset password."
                    )}
                </div>
            `;
        }


    } catch (error) {

        console.error(
            "PASSWORD RESET CONFIRM ERROR:",
            error
        );


        messageDiv.innerHTML = `
            <div class="alert alert-danger">
                Server connection error.
            </div>
        `;
    }
}



function getAccessToken() {

    return localStorage.getItem(
        "accessToken"
    );
}



function getLoggedUser() {

    const userData =
        localStorage.getItem(
            "loggedUser"
        );


    if (!userData) {
        return null;
    }


    try {

        return JSON.parse(
            userData
        );


    } catch (error) {

        console.error(
            "INVALID USER DATA:",
            error
        );


        return null;
    }
}


function getAuthHeaders() {

    const token =
        getAccessToken();


    if (!token) {

        return {
            "Content-Type":
                "application/json"
        };
    }


    return {
        "Content-Type":
            "application/json",

        "Authorization":
            `Bearer ${token}`
    };
}




function isAuthenticated() {

    const token =
        getAccessToken();


    const user =
        getLoggedUser();


    return Boolean(
        token &&
        user
    );
}




function clearAuthentication() {

    localStorage.removeItem(
        "accessToken"
    );


    localStorage.removeItem(
        "loggedUser"
    );
}


function logout() {

    clearAuthentication();


    localStorage.removeItem(
        "suggestionToConvert"
    );


    window.location.href =
        "login.html";
}